// Data loader — scans ~/.copilot/session-state/ and parses events + workspace files

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import YAML from 'yaml'
import { estimateInputTokens } from '../cost/pricing.js'
import type {
  CopilotEvent,
  SessionData,
  SessionStartEvent,
  AssistantMessageEvent,
  UserMessageEvent,
  ToolExecutionStartEvent,
  WorkspaceYaml,
} from './types.js'

/** Default Copilot CLI data directory */
export function getCopilotDir(): string {
  return resolve(homedir(), '.copilot')
}

/** Get session-state directory path */
export function getSessionStateDir(copilotDir?: string): string {
  return join(copilotDir ?? getCopilotDir(), 'session-state')
}

/** List all session directories */
export function listSessionDirs(copilotDir?: string): string[] {
  const dir = getSessionStateDir(copilotDir)
  if (!existsSync(dir)) return []

  return readdirSync(dir, { withFileTypes: true })
    .filter(d => d.isDirectory())
    .map(d => join(dir, d.name))
}

/** Parse a single JSONL line into a typed event */
function parseEventLine(line: string): CopilotEvent | null {
  const trimmed = line.trim()
  if (!trimmed) return null
  try {
    return JSON.parse(trimmed) as CopilotEvent
  } catch {
    return null
  }
}

/** Load and parse events.jsonl from a session directory */
export function loadSessionEvents(sessionDir: string): CopilotEvent[] {
  const eventsFile = join(sessionDir, 'events.jsonl')
  if (!existsSync(eventsFile)) return []

  const content = readFileSync(eventsFile, 'utf-8')
  return content
    .split('\n')
    .map(parseEventLine)
    .filter((e): e is CopilotEvent => e !== null)
}

/** Load workspace.yaml from a session directory */
export function loadWorkspace(sessionDir: string): WorkspaceYaml | null {
  const wsFile = join(sessionDir, 'workspace.yaml')
  if (!existsSync(wsFile)) return null

  try {
    const content = readFileSync(wsFile, 'utf-8')
    return YAML.parse(content) as WorkspaceYaml
  } catch {
    return null
  }
}

/** Aggregate events into a SessionData structure */
export function aggregateSession(
  sessionDir: string,
  events: CopilotEvent[],
  workspace: WorkspaceYaml | null,
): SessionData | null {
  const sessionStart = events.find(
    (e): e is SessionStartEvent => e.type === 'session.start',
  )
  if (!sessionStart) return null

  const data = sessionStart.data
  let outputTokens = 0
  let estimatedInput = 0
  let userMessages = 0
  let assistantMessages = 0
  let toolCalls = 0
  let turns = 0
  let subagents = 0
  let endTime: Date | undefined
  const toolUsage = new Map<string, number>()

  for (const event of events) {
    switch (event.type) {
      case 'assistant.message': {
        const msg = event as AssistantMessageEvent
        assistantMessages++
        if (msg.data.outputTokens) {
          outputTokens += msg.data.outputTokens
        }
        break
      }
      case 'user.message': {
        const msg = event as UserMessageEvent
        userMessages++
        const contentLen = (msg.data.content ?? '').length
        estimatedInput += estimateInputTokens(contentLen)
        break
      }
      case 'tool.execution_start': {
        const tool = event as ToolExecutionStartEvent
        toolCalls++
        const name = tool.data.toolName ?? 'unknown'
        toolUsage.set(name, (toolUsage.get(name) ?? 0) + 1)
        break
      }
      case 'assistant.turn_start':
        turns++
        break
      case 'subagent.started':
        subagents++
        break
      case 'session.shutdown':
        endTime = new Date(event.timestamp)
        break
    }
  }

  // Use file mtime as fallback end time
  if (!endTime) {
    try {
      const eventsFile = join(sessionDir, 'events.jsonl')
      const stat = statSync(eventsFile)
      endTime = stat.mtime
    } catch { /* ignore */ }
  }

  const sessionId = data.sessionId ?? sessionDir.split(/[\\/]/).pop() ?? 'unknown'

  return {
    id: sessionId,
    startTime: new Date(data.startTime),
    endTime,
    model: data.selectedModel ?? 'unknown',
    repository: data.context?.repository ?? workspace?.repository,
    branch: data.context?.branch ?? workspace?.branch,
    cwd: data.context?.cwd ?? workspace?.cwd ?? '',
    copilotVersion: data.copilotVersion,
    outputTokens,
    estimatedInputTokens: estimatedInput,
    userMessages,
    assistantMessages,
    toolCalls,
    turns,
    subagents,
    summary: workspace?.summary,
    toolUsage,
  }
}

export interface LoadOptions {
  /** Custom Copilot directory path */
  copilotDir?: string
  /** Only load sessions since this date */
  since?: Date
  /** Only load sessions until this date */
  until?: Date
}

/** Load all sessions and return aggregated data */
export function loadAllSessions(opts: LoadOptions = {}): SessionData[] {
  const sessionDirs = listSessionDirs(opts.copilotDir)
  const sessions: SessionData[] = []

  for (const dir of sessionDirs) {
    const events = loadSessionEvents(dir)
    const workspace = loadWorkspace(dir)
    const session = aggregateSession(dir, events, workspace)
    if (!session) continue

    // Apply date filters
    if (opts.since && session.startTime < opts.since) continue
    if (opts.until && session.startTime > opts.until) continue

    sessions.push(session)
  }

  return sessions.sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
}
