// Copilot CLI event types — parsed from ~/.copilot/session-state/<uuid>/events.jsonl

/** Base event structure — all events share this shape */
export interface BaseEvent {
  type: string
  id: string
  timestamp: string
  parentId: string | null
  data: Record<string, unknown>
}

/** session.start event */
export interface SessionStartEvent extends BaseEvent {
  type: 'session.start'
  data: {
    sessionId: string
    version: number
    producer: string
    copilotVersion: string
    startTime: string
    selectedModel: string
    context: {
      cwd: string
      gitRoot?: string
      branch?: string
      headCommit?: string
      repository?: string
      hostType?: string
      baseCommit?: string
    }
    alreadyInUse?: boolean
  }
}

/** session.shutdown event */
export interface SessionShutdownEvent extends BaseEvent {
  type: 'session.shutdown'
  data: {
    reason?: string
  }
}

/** user.message event */
export interface UserMessageEvent extends BaseEvent {
  type: 'user.message'
  data: {
    content: string
    transformedContent?: string
    attachments: unknown[]
    interactionId: string
  }
}

/** assistant.message event — contains outputTokens */
export interface AssistantMessageEvent extends BaseEvent {
  type: 'assistant.message'
  data: {
    messageId: string
    content: string
    toolRequests: unknown[]
    interactionId: string
    outputTokens: number
  }
}

/** assistant.turn_start event */
export interface TurnStartEvent extends BaseEvent {
  type: 'assistant.turn_start'
  data: {
    turnId: string
    interactionId?: string
  }
}

/** assistant.turn_end event */
export interface TurnEndEvent extends BaseEvent {
  type: 'assistant.turn_end'
  data: {
    turnId: string
  }
}

/** tool.execution_start event */
export interface ToolExecutionStartEvent extends BaseEvent {
  type: 'tool.execution_start'
  data: {
    toolName: string
    toolCallId: string
    [key: string]: unknown
  }
}

/** tool.execution_complete event */
export interface ToolExecutionCompleteEvent extends BaseEvent {
  type: 'tool.execution_complete'
  data: {
    toolName: string
    toolCallId: string
    [key: string]: unknown
  }
}

/** subagent.started event */
export interface SubagentStartedEvent extends BaseEvent {
  type: 'subagent.started'
  data: {
    agentId?: string
    [key: string]: unknown
  }
}

/** subagent.completed event */
export interface SubagentCompletedEvent extends BaseEvent {
  type: 'subagent.completed'
  data: {
    agentId?: string
    [key: string]: unknown
  }
}

export type CopilotEvent =
  | SessionStartEvent
  | SessionShutdownEvent
  | UserMessageEvent
  | AssistantMessageEvent
  | TurnStartEvent
  | TurnEndEvent
  | ToolExecutionStartEvent
  | ToolExecutionCompleteEvent
  | SubagentStartedEvent
  | SubagentCompletedEvent
  | BaseEvent

// --- Workspace YAML ---

export interface WorkspaceYaml {
  id: string
  cwd: string
  git_root?: string
  repository?: string
  host_type?: string
  branch?: string
  summary_count?: number
  created_at: string
  updated_at: string
  summary?: string
}

// --- Aggregated session data ---

export interface SessionData {
  id: string
  startTime: Date
  endTime?: Date
  model: string
  repository?: string
  branch?: string
  cwd: string
  copilotVersion?: string
  outputTokens: number
  estimatedInputTokens: number
  /** Cache read tokens (Claude Code) — much cheaper than regular input */
  cacheReadTokens?: number
  /** Cache creation tokens (Claude Code) — slightly more expensive than input */
  cacheCreationTokens?: number
  userMessages: number
  assistantMessages: number
  toolCalls: number
  turns: number
  subagents: number
  summary?: string
  toolUsage: Map<string, number>
}

// --- Report types ---

export interface DailyReport {
  date: string
  sessions: number
  outputTokens: number
  estimatedInputTokens: number
  estimatedCost: number
  models: string[]
  toolCalls: number
}

export interface MonthlyReport {
  month: string
  sessions: number
  outputTokens: number
  estimatedInputTokens: number
  estimatedCost: number
  topModel: string
  toolCalls: number
}

export interface ModelReport {
  model: string
  sessions: number
  messages: number
  outputTokens: number
  estimatedInputTokens: number
  estimatedCost: number
}
