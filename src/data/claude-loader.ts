// Data loader for Claude Code — reads conversation JSONL files from ~/.claude/projects/

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { homedir } from 'node:os'
import type { SessionData } from './types.js'
import type { LoadOptions } from './loader.js'

/** Default Claude Code data directory */
export function getClaudeDir(): string {
  return resolve(homedir(), '.claude')
}

// --- Conversation JSONL message types ---

interface ClaudeMessage {
  type: string
  timestamp?: string
  sessionId?: string
  cwd?: string
  gitBranch?: string
  message?: {
    role: string
    model?: string
    content?: MessageContent[]
    usage?: TokenUsage
  }
}

interface MessageContent {
  type: string // 'text', 'tool_use', 'tool_result'
  name?: string // tool name for tool_use
}

interface TokenUsage {
  input_tokens: number
  output_tokens: number
  cache_read_input_tokens?: number
  cache_creation_input_tokens?: number
}

/** Normalize Claude model IDs to friendly display names */
function normalizeModel(modelId: string): string {
  if (modelId.includes('opus-4-6') || modelId.includes('opus-4.6')) return 'claude-opus-4.6'
  if (modelId.includes('opus-4-5') || modelId.includes('opus-4.5')) return 'claude-opus-4.5'
  if (modelId.includes('sonnet-4-6') || modelId.includes('sonnet-4.6')) return 'claude-sonnet-4.6'
  if (modelId.includes('sonnet-4-5') || modelId.includes('sonnet-4.5')) return 'claude-sonnet-4.5'
  if (modelId.includes('sonnet-4')) return 'claude-sonnet-4'
  if (modelId.includes('haiku-4-5') || modelId.includes('haiku-4.5')) return 'claude-haiku-4.5'
  return modelId
}

/** Extract repo name from project directory path */
function extractRepo(projectDir: string): string | undefined {
  // e.g. "C--Users-chongdihuang-repos-NitroUMDPFork02" → "NitroUMDPFork02"
  const parts = projectDir.replace(/^[Cc]--/, '').split('-')
  // Find the "repos" segment and take everything after
  const reposIdx = parts.indexOf('repos')
  if (reposIdx >= 0 && reposIdx < parts.length - 1) {
    return parts.slice(reposIdx + 1).join('-')
  }
  // Fallback: take last meaningful segment
  return parts[parts.length - 1] || undefined
}

/** Extract repo name from cwd path */
function extractRepoFromCwd(cwd: string): string | undefined {
  if (!cwd) return undefined
  const parts = cwd.replace(/\\/g, '/').split('/')
  return parts[parts.length - 1] || undefined
}

/** Find all conversation JSONL files */
function findConversationFiles(claudeDir: string): Array<{ file: string; projectDir: string }> {
  const projectsDir = join(claudeDir, 'projects')
  if (!existsSync(projectsDir)) return []

  const results: Array<{ file: string; projectDir: string }> = []

  try {
    const projectDirs = readdirSync(projectsDir, { withFileTypes: true })
      .filter((d: { isDirectory: () => boolean }) => d.isDirectory())

    for (const dir of projectDirs) {
      const dirPath = join(projectsDir, dir.name)
      try {
        const files = readdirSync(dirPath)
          .filter((f: string) => f.endsWith('.jsonl'))

        for (const f of files) {
          results.push({ file: join(dirPath, f), projectDir: dir.name })
        }
      } catch { /* skip inaccessible dirs */ }
    }
  } catch { /* skip if projects dir unreadable */ }

  return results
}

/** Parse a conversation JSONL file into a SessionData */
function parseConversation(
  filePath: string,
  projectDir: string,
): SessionData | null {
  let content: string
  try {
    content = readFileSync(filePath, 'utf-8')
  } catch {
    return null
  }

  const lines = content.split('\n')
  let sessionId: string | undefined
  let model = 'unknown'
  let cwd = ''
  let branch: string | undefined
  let firstTimestamp: Date | undefined
  let lastTimestamp: Date | undefined
  let outputTokens = 0
  let inputTokens = 0
  let cacheReadTokens = 0
  let cacheCreationTokens = 0
  let userMessages = 0
  let assistantMessages = 0
  let toolCalls = 0
  const toolUsage = new Map<string, number>()

  for (const line of lines) {
    if (!line.trim()) continue
    let msg: ClaudeMessage
    try {
      msg = JSON.parse(line) as ClaudeMessage
    } catch {
      continue
    }

    // Track timestamps
    if (msg.timestamp) {
      const ts = new Date(msg.timestamp)
      if (!isNaN(ts.getTime())) {
        if (!firstTimestamp || ts < firstTimestamp) firstTimestamp = ts
        if (!lastTimestamp || ts > lastTimestamp) lastTimestamp = ts
      }
    }

    // Extract session metadata
    if (msg.sessionId && !sessionId) sessionId = msg.sessionId
    if (msg.cwd && !cwd) cwd = msg.cwd
    if (msg.gitBranch && !branch) branch = msg.gitBranch

    if (msg.type === 'user') {
      userMessages++
    } else if (msg.type === 'assistant' && msg.message) {
      assistantMessages++

      // Model
      if (msg.message.model) {
        model = normalizeModel(msg.message.model)
      }

      // Token usage
      const usage = msg.message.usage
      if (usage) {
        outputTokens += usage.output_tokens ?? 0
        inputTokens += usage.input_tokens ?? 0
        cacheReadTokens += usage.cache_read_input_tokens ?? 0
        cacheCreationTokens += usage.cache_creation_input_tokens ?? 0
      }

      // Count tool calls from content
      if (msg.message.content) {
        for (const c of msg.message.content) {
          if (c.type === 'tool_use') {
            toolCalls++
            const name = c.name ?? 'unknown'
            toolUsage.set(name, (toolUsage.get(name) ?? 0) + 1)
          }
        }
      }
    }
  }

  if (!firstTimestamp) return null

  // Use filename UUID as sessionId fallback
  if (!sessionId) {
    const match = filePath.match(/([0-9a-f-]{36})\.jsonl$/)
    sessionId = match?.[1] ?? 'unknown'
  }

  const repository = extractRepoFromCwd(cwd) ?? extractRepo(projectDir)

  // estimatedInputTokens = total input context (direct + cache read + cache write)
  const totalInputTokens = inputTokens + cacheCreationTokens + cacheReadTokens

  return {
    id: sessionId,
    startTime: firstTimestamp,
    endTime: lastTimestamp,
    model,
    repository,
    branch,
    cwd,
    copilotVersion: undefined,
    outputTokens,
    estimatedInputTokens: totalInputTokens,
    cacheReadTokens,
    cacheCreationTokens,
    userMessages,
    assistantMessages,
    toolCalls,
    turns: userMessages,
    subagents: 0,
    summary: undefined,
    toolUsage,
  }
}

/** Load all Claude Code sessions and return aggregated data */
export function loadClaudeSessions(opts: LoadOptions = {}): SessionData[] {
  const claudeDir = opts.claudeDir ?? getClaudeDir()
  const conversationFiles = findConversationFiles(claudeDir)

  const sessions: SessionData[] = []

  for (const { file, projectDir } of conversationFiles) {
    const session = parseConversation(file, projectDir)
    if (!session) continue

    // Apply date filters
    if (opts.since && session.startTime < opts.since) continue
    if (opts.until && session.startTime > opts.until) continue

    sessions.push(session)
  }

  return sessions.sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
}
