// SQLite export — writes session data to a local .db file for Grafana

import Database from 'better-sqlite3'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import { calculateCost } from '../cost/pricing.js'
import type { SessionData } from '../data/types.js'

const DEFAULT_DB_PATH = resolve(homedir(), 'OneDrive', 'gcusage', 'usage.db')

/** Initialize database schema */
function initSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS sessions (
      id              TEXT PRIMARY KEY,
      provider        TEXT NOT NULL,         -- 'copilot' or 'claude'
      start_time      TEXT NOT NULL,         -- ISO 8601
      end_time        TEXT,
      date            TEXT NOT NULL,         -- YYYY-MM-DD (for easy Grafana grouping)
      month           TEXT NOT NULL,         -- YYYY-MM
      model           TEXT NOT NULL,
      repository      TEXT,
      branch          TEXT,
      cwd             TEXT,
      output_tokens   INTEGER NOT NULL DEFAULT 0,
      input_tokens    INTEGER NOT NULL DEFAULT 0,
      cache_read_tokens    INTEGER NOT NULL DEFAULT 0,
      cache_creation_tokens INTEGER NOT NULL DEFAULT 0,
      estimated_cost  REAL NOT NULL DEFAULT 0,
      user_messages   INTEGER NOT NULL DEFAULT 0,
      assistant_messages INTEGER NOT NULL DEFAULT 0,
      tool_calls      INTEGER NOT NULL DEFAULT 0,
      turns           INTEGER NOT NULL DEFAULT 0,
      subagents       INTEGER NOT NULL DEFAULT 0,
      updated_at      TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions(date);
    CREATE INDEX IF NOT EXISTS idx_sessions_month ON sessions(month);
    CREATE INDEX IF NOT EXISTS idx_sessions_provider ON sessions(provider);
    CREATE INDEX IF NOT EXISTS idx_sessions_model ON sessions(model);
    CREATE INDEX IF NOT EXISTS idx_sessions_repository ON sessions(repository);
  `)

  // Tool usage detail table
  db.exec(`
    CREATE TABLE IF NOT EXISTS tool_usage (
      session_id  TEXT NOT NULL,
      tool_name   TEXT NOT NULL,
      call_count  INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (session_id, tool_name),
      FOREIGN KEY (session_id) REFERENCES sessions(id)
    );
  `)

  // Handy views for Grafana
  db.exec(`
    CREATE VIEW IF NOT EXISTS daily_summary AS
    SELECT
      date,
      provider,
      COUNT(*)              AS sessions,
      SUM(output_tokens)    AS output_tokens,
      SUM(input_tokens)     AS input_tokens,
      SUM(cache_read_tokens) AS cache_read_tokens,
      SUM(estimated_cost)   AS estimated_cost,
      SUM(tool_calls)       AS tool_calls,
      SUM(user_messages)    AS user_messages
    FROM sessions
    GROUP BY date, provider
    ORDER BY date;
  `)

  db.exec(`
    CREATE VIEW IF NOT EXISTS monthly_summary AS
    SELECT
      month,
      provider,
      COUNT(*)              AS sessions,
      SUM(output_tokens)    AS output_tokens,
      SUM(input_tokens)     AS input_tokens,
      SUM(estimated_cost)   AS estimated_cost,
      SUM(tool_calls)       AS tool_calls
    FROM sessions
    GROUP BY month, provider
    ORDER BY month;
  `)

  db.exec(`
    CREATE VIEW IF NOT EXISTS model_summary AS
    SELECT
      model,
      provider,
      COUNT(*)              AS sessions,
      SUM(output_tokens)    AS output_tokens,
      SUM(input_tokens)     AS input_tokens,
      SUM(estimated_cost)   AS estimated_cost,
      SUM(assistant_messages) AS messages
    FROM sessions
    GROUP BY model, provider
    ORDER BY estimated_cost DESC;
  `)

  db.exec(`
    CREATE VIEW IF NOT EXISTS top_tools AS
    SELECT
      tool_name,
      SUM(call_count) AS total_calls,
      COUNT(DISTINCT session_id) AS sessions_used
    FROM tool_usage
    GROUP BY tool_name
    ORDER BY total_calls DESC;
  `)
}

/** Detect provider from session data heuristics */
function detectProvider(session: SessionData): string {
  // Claude sessions have cache tokens and claude model names
  if (session.cacheReadTokens || session.cacheCreationTokens) return 'claude'
  if (session.model.includes('claude')) return 'claude'
  // Copilot sessions have copilotVersion
  if (session.copilotVersion) return 'copilot'
  // Default based on model name
  if (session.model.includes('gpt') || session.model.includes('gemini')) return 'copilot'
  return 'unknown'
}

/** Upsert sessions into the database */
function upsertSessions(db: Database.Database, sessions: SessionData[]): { inserted: number; updated: number } {
  const upsertStmt = db.prepare(`
    INSERT INTO sessions (
      id, provider, start_time, end_time, date, month,
      model, repository, branch, cwd,
      output_tokens, input_tokens, cache_read_tokens, cache_creation_tokens,
      estimated_cost, user_messages, assistant_messages,
      tool_calls, turns, subagents, updated_at
    ) VALUES (
      @id, @provider, @start_time, @end_time, @date, @month,
      @model, @repository, @branch, @cwd,
      @output_tokens, @input_tokens, @cache_read_tokens, @cache_creation_tokens,
      @estimated_cost, @user_messages, @assistant_messages,
      @tool_calls, @turns, @subagents, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      output_tokens = @output_tokens,
      input_tokens = @input_tokens,
      cache_read_tokens = @cache_read_tokens,
      cache_creation_tokens = @cache_creation_tokens,
      estimated_cost = @estimated_cost,
      user_messages = @user_messages,
      assistant_messages = @assistant_messages,
      tool_calls = @tool_calls,
      turns = @turns,
      updated_at = datetime('now')
  `)

  const deleteToolsStmt = db.prepare('DELETE FROM tool_usage WHERE session_id = ?')
  const insertToolStmt = db.prepare(
    'INSERT INTO tool_usage (session_id, tool_name, call_count) VALUES (?, ?, ?)',
  )

  // Check which IDs already exist
  const existingIds = new Set(
    (db.prepare('SELECT id FROM sessions').all() as Array<{ id: string }>).map(r => r.id),
  )

  let inserted = 0
  let updated = 0

  const runAll = db.transaction(() => {
    for (const s of sessions) {
      const date = s.startTime.toISOString().slice(0, 10)
      const month = s.startTime.toISOString().slice(0, 7)
      const cost = calculateCost(
        s.model, s.outputTokens, s.estimatedInputTokens,
        s.cacheReadTokens, s.cacheCreationTokens,
      )

      upsertStmt.run({
        id: s.id,
        provider: detectProvider(s),
        start_time: s.startTime.toISOString(),
        end_time: s.endTime?.toISOString() ?? null,
        date,
        month,
        model: s.model,
        repository: s.repository ?? null,
        branch: s.branch ?? null,
        cwd: s.cwd || null,
        output_tokens: s.outputTokens,
        input_tokens: s.estimatedInputTokens,
        cache_read_tokens: s.cacheReadTokens ?? 0,
        cache_creation_tokens: s.cacheCreationTokens ?? 0,
        estimated_cost: Math.round(cost * 10000) / 10000,
        user_messages: s.userMessages,
        assistant_messages: s.assistantMessages,
        tool_calls: s.toolCalls,
        turns: s.turns,
        subagents: s.subagents,
      })

      if (existingIds.has(s.id)) {
        updated++
      } else {
        inserted++
      }

      // Upsert tool usage
      if (s.toolUsage.size > 0) {
        deleteToolsStmt.run(s.id)
        for (const [name, count] of s.toolUsage) {
          insertToolStmt.run(s.id, name, count)
        }
      }
    }
  })

  runAll()
  return { inserted, updated }
}

export interface ExportOptions {
  dbPath?: string
}

/** Open database with standard pragmas */
export function openDatabase(dbPath: string): Database.Database {
  const db = new Database(dbPath)
  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  return db
}

/** Export sessions to SQLite database */
export function exportToSqlite(
  sessions: SessionData[],
  opts: ExportOptions = {},
): { dbPath: string; inserted: number; updated: number; total: number; facets?: number } {
  const dbPath = opts.dbPath ?? DEFAULT_DB_PATH

  const db = openDatabase(dbPath)

  try {
    initSchema(db)
    const { inserted, updated } = upsertSessions(db, sessions)
    const total = (db.prepare('SELECT COUNT(*) AS cnt FROM sessions').get() as { cnt: number }).cnt

    return { dbPath, inserted, updated, total }
  } finally {
    db.close()
  }
}
