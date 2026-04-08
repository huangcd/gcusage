// Facets loader — reads Claude Code session quality data from ~/.claude/usage-data/facets/

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import type Database from 'better-sqlite3'

interface FacetData {
  session_id: string
  underlying_goal?: string
  goal_categories?: Record<string, number>
  outcome?: string
  user_satisfaction_counts?: Record<string, number>
  claude_helpfulness?: string
  session_type?: string
  friction_counts?: Record<string, number>
  friction_detail?: string
  primary_success?: string
  brief_summary?: string
}

/** Initialize facets tables */
export function initFacetsSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS session_facets (
      session_id        TEXT PRIMARY KEY,
      outcome           TEXT,
      helpfulness       TEXT,
      session_type      TEXT,
      primary_success   TEXT,
      brief_summary     TEXT,
      friction_detail   TEXT,
      updated_at        TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS friction_events (
      session_id  TEXT NOT NULL,
      friction_type TEXT NOT NULL,
      count       INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (session_id, friction_type),
      FOREIGN KEY (session_id) REFERENCES session_facets(session_id)
    );

    CREATE TABLE IF NOT EXISTS satisfaction_events (
      session_id  TEXT NOT NULL,
      satisfaction_type TEXT NOT NULL,
      count       INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (session_id, satisfaction_type),
      FOREIGN KEY (session_id) REFERENCES session_facets(session_id)
    );

    CREATE TABLE IF NOT EXISTS goal_categories (
      session_id  TEXT NOT NULL,
      category    TEXT NOT NULL,
      count       INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (session_id, category),
      FOREIGN KEY (session_id) REFERENCES session_facets(session_id)
    );
  `)

  // Views for Grafana
  db.exec(`
    CREATE VIEW IF NOT EXISTS outcome_summary AS
    SELECT outcome, COUNT(*) AS sessions
    FROM session_facets
    GROUP BY outcome ORDER BY sessions DESC;
  `)

  db.exec(`
    CREATE VIEW IF NOT EXISTS friction_summary AS
    SELECT friction_type, SUM(count) AS total
    FROM friction_events
    GROUP BY friction_type ORDER BY total DESC;
  `)

  db.exec(`
    CREATE VIEW IF NOT EXISTS satisfaction_summary AS
    SELECT satisfaction_type, SUM(count) AS total
    FROM satisfaction_events
    GROUP BY satisfaction_type ORDER BY total DESC;
  `)

  db.exec(`
    CREATE VIEW IF NOT EXISTS goal_summary AS
    SELECT category, SUM(count) AS total
    FROM goal_categories
    GROUP BY category ORDER BY total DESC;
  `)
}

/** Load and insert facets data */
export function loadFacets(db: Database.Database, claudeDir?: string): { loaded: number } {
  const dir = join(claudeDir ?? resolve(homedir(), '.claude'), 'usage-data', 'facets')
  if (!existsSync(dir)) return { loaded: 0 }

  const files = readdirSync(dir).filter((f: string) => f.endsWith('.json'))

  const upsertFacet = db.prepare(`
    INSERT INTO session_facets (session_id, outcome, helpfulness, session_type, primary_success, brief_summary, friction_detail, updated_at)
    VALUES (@session_id, @outcome, @helpfulness, @session_type, @primary_success, @brief_summary, @friction_detail, datetime('now'))
    ON CONFLICT(session_id) DO UPDATE SET
      outcome=@outcome, helpfulness=@helpfulness, session_type=@session_type,
      primary_success=@primary_success, brief_summary=@brief_summary, friction_detail=@friction_detail,
      updated_at=datetime('now')
  `)

  const deleteFriction = db.prepare('DELETE FROM friction_events WHERE session_id = ?')
  const insertFriction = db.prepare('INSERT INTO friction_events (session_id, friction_type, count) VALUES (?, ?, ?)')

  const deleteSatisfaction = db.prepare('DELETE FROM satisfaction_events WHERE session_id = ?')
  const insertSatisfaction = db.prepare('INSERT INTO satisfaction_events (session_id, satisfaction_type, count) VALUES (?, ?, ?)')

  const deleteGoals = db.prepare('DELETE FROM goal_categories WHERE session_id = ?')
  const insertGoal = db.prepare('INSERT INTO goal_categories (session_id, category, count) VALUES (?, ?, ?)')

  let loaded = 0

  const runAll = db.transaction(() => {
    for (const f of files) {
      try {
        const raw = readFileSync(join(dir, f), 'utf-8')
        const data = JSON.parse(raw) as FacetData

        const sessionId = data.session_id ?? f.replace('.json', '')

        upsertFacet.run({
          session_id: sessionId,
          outcome: data.outcome ?? null,
          helpfulness: data.claude_helpfulness ?? null,
          session_type: data.session_type ?? null,
          primary_success: data.primary_success ?? null,
          brief_summary: data.brief_summary ?? null,
          friction_detail: data.friction_detail ?? null,
        })

        // Friction
        if (data.friction_counts) {
          deleteFriction.run(sessionId)
          for (const [type, count] of Object.entries(data.friction_counts)) {
            insertFriction.run(sessionId, type, count as number)
          }
        }

        // Satisfaction
        if (data.user_satisfaction_counts) {
          deleteSatisfaction.run(sessionId)
          for (const [type, count] of Object.entries(data.user_satisfaction_counts)) {
            insertSatisfaction.run(sessionId, type, count as number)
          }
        }

        // Goals
        if (data.goal_categories) {
          deleteGoals.run(sessionId)
          for (const [cat, count] of Object.entries(data.goal_categories)) {
            insertGoal.run(sessionId, cat, count as number)
          }
        }

        loaded++
      } catch { /* skip malformed */ }
    }
  })

  runAll()
  return { loaded }
}
