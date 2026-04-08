// Daily report command — aggregate by date

import pc from 'picocolors'
import { loadAllSessions, type LoadOptions, type Provider } from '../data/loader.js'
import { calculateCost } from '../cost/pricing.js'
import { createTable, printTable } from '../ui/table.js'
import {
  formatNumber,
  formatCost,
  formatCostColored,
  formatTokens,
  formatDate,
  getProviderLabel,
} from '../ui/format.js'
import type { DailyReport, SessionData } from '../data/types.js'

/** Build daily reports from session data */
export function buildDailyReports(sessions: SessionData[]): DailyReport[] {
  const byDate = new Map<string, SessionData[]>()

  for (const s of sessions) {
    const date = formatDate(s.startTime)
    const arr = byDate.get(date) ?? []
    arr.push(s)
    byDate.set(date, arr)
  }

  const reports: DailyReport[] = []
  for (const [date, daySessions] of byDate) {
    const models = new Set<string>()
    let outputTokens = 0
    let estimatedInputTokens = 0
    let toolCalls = 0

    for (const s of daySessions) {
      models.add(s.model)
      outputTokens += s.outputTokens
      estimatedInputTokens += s.estimatedInputTokens
      toolCalls += s.toolCalls
    }

    const estimatedCost = daySessions.reduce(
      (sum, s) => sum + calculateCost(s.model, s.outputTokens, s.estimatedInputTokens, s.cacheReadTokens, s.cacheCreationTokens),
      0,
    )

    reports.push({
      date,
      sessions: daySessions.length,
      outputTokens,
      estimatedInputTokens,
      estimatedCost,
      models: [...models],
      toolCalls,
    })
  }

  return reports.sort((a, b) => a.date.localeCompare(b.date))
}

/** Run daily report */
export function runDaily(opts: LoadOptions & { json?: boolean }): void {
  const sessions = loadAllSessions(opts)
  const reports = buildDailyReports(sessions)

  if (opts.json) {
    console.log(JSON.stringify(reports, null, 2))
    return
  }

  if (reports.length === 0) {
    console.log(pc.dim('No sessions found.'))
    return
  }

  const providerLabel = getProviderLabel(opts.provider)
  console.log(pc.bold(`\n📊 ${providerLabel} — Daily Usage Report\n`))

  const table = createTable([
    { header: 'Date', align: 'left' },
    { header: 'Sessions' },
    { header: 'Output Tokens' },
    { header: 'Est. Input' },
    { header: 'Est. Cost' },
    { header: 'Tools' },
    { header: 'Models', align: 'left' },
  ])

  let totalSessions = 0
  let totalOutput = 0
  let totalInput = 0
  let totalCost = 0
  let totalTools = 0

  for (const r of reports) {
    table.push([
      r.date,
      formatNumber(r.sessions),
      formatTokens(r.outputTokens),
      formatTokens(r.estimatedInputTokens),
      formatCostColored(r.estimatedCost),
      formatNumber(r.toolCalls),
      pc.dim(r.models.join(', ')),
    ])
    totalSessions += r.sessions
    totalOutput += r.outputTokens
    totalInput += r.estimatedInputTokens
    totalCost += r.estimatedCost
    totalTools += r.toolCalls
  }

  // Totals row
  table.push([
    pc.bold('Total'),
    pc.bold(formatNumber(totalSessions)),
    pc.bold(formatNumber(totalOutput)),
    pc.bold(formatNumber(totalInput)),
    pc.bold(formatCost(totalCost)),
    pc.bold(formatNumber(totalTools)),
    '',
  ])

  printTable(table)
  console.log(pc.dim(`  ${reports.length} days, ${formatNumber(totalSessions)} sessions\n`))
}
