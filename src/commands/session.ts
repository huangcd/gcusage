// Session report command — per-session breakdown

import pc from 'picocolors'
import { loadAllSessions, type LoadOptions, type Provider } from '../data/loader.js'
import { calculateCost } from '../cost/pricing.js'
import { createTable, printTable } from '../ui/table.js'
import {
  formatNumber,
  formatCostColored,
  formatTokens,
  formatDuration,
  truncate,
  getProviderLabel,
} from '../ui/format.js'
import type { SessionData } from '../data/types.js'

/** Run session report */
export function runSession(opts: LoadOptions & { json?: boolean }): void {
  const sessions = loadAllSessions(opts)

  if (opts.json) {
    const jsonSessions = sessions.map(s => ({
      ...s,
      startTime: s.startTime.toISOString(),
      endTime: s.endTime?.toISOString(),
      toolUsage: Object.fromEntries(s.toolUsage),
    }))
    console.log(JSON.stringify(jsonSessions, null, 2))
    return
  }

  if (sessions.length === 0) {
    console.log(pc.dim('No sessions found.'))
    return
  }

  const providerLabel = getProviderLabel(opts.provider)
  console.log(pc.bold(`\n💬 ${providerLabel} — Session Report\n`))

  const table = createTable([
    { header: 'Session ID', align: 'left' },
    { header: 'Date', align: 'left' },
    { header: 'Model', align: 'left' },
    { header: 'Out Tokens' },
    { header: 'Tools' },
    { header: 'Turns' },
    { header: 'Duration' },
    { header: 'Est. Cost' },
    { header: 'Repo', align: 'left' },
  ])

  // Show most recent sessions first (last 50)
  const recent = sessions.slice(-50).reverse()

  for (const s of recent) {
    const duration = s.endTime
      ? formatDuration(s.endTime.getTime() - s.startTime.getTime())
      : pc.dim('—')

    const cost = calculateCost(s.model, s.outputTokens, s.estimatedInputTokens, s.cacheReadTokens, s.cacheCreationTokens)
    const repo = s.repository ? truncate(s.repository, 30) : pc.dim('—')

    table.push([
      pc.dim(s.id.slice(0, 8)),
      s.startTime.toISOString().slice(0, 16).replace('T', ' '),
      truncate(s.model, 20),
      formatTokens(s.outputTokens),
      formatNumber(s.toolCalls),
      formatNumber(s.turns),
      duration,
      formatCostColored(cost),
      repo,
    ])
  }

  printTable(table)

  const shown = recent.length
  const total = sessions.length
  console.log(pc.dim(`  Showing ${shown}${total > shown ? ` of ${total}` : ''} sessions (most recent first)\n`))
}
