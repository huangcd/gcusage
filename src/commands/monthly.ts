// Monthly report command — aggregate by month

import pc from 'picocolors'
import { loadAllSessions, type LoadOptions, type Provider } from '../data/loader.js'
import { calculateCost } from '../cost/pricing.js'
import { createTable, printTable } from '../ui/table.js'
import {
  formatNumber,
  formatCost,
  formatCostColored,
  formatTokens,
  formatMonth,
  getProviderLabel,
} from '../ui/format.js'
import type { MonthlyReport, SessionData } from '../data/types.js'

/** Build monthly reports from session data */
export function buildMonthlyReports(sessions: SessionData[]): MonthlyReport[] {
  const byMonth = new Map<string, SessionData[]>()

  for (const s of sessions) {
    const month = formatMonth(s.startTime)
    const arr = byMonth.get(month) ?? []
    arr.push(s)
    byMonth.set(month, arr)
  }

  const reports: MonthlyReport[] = []
  for (const [month, monthSessions] of byMonth) {
    const modelCounts = new Map<string, number>()
    let outputTokens = 0
    let estimatedInputTokens = 0
    let toolCalls = 0

    for (const s of monthSessions) {
      modelCounts.set(s.model, (modelCounts.get(s.model) ?? 0) + 1)
      outputTokens += s.outputTokens
      estimatedInputTokens += s.estimatedInputTokens
      toolCalls += s.toolCalls
    }

    const topModel = [...modelCounts.entries()]
      .sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'unknown'

    const estimatedCost = monthSessions.reduce(
      (sum, s) => sum + calculateCost(s.model, s.outputTokens, s.estimatedInputTokens, s.cacheReadTokens, s.cacheCreationTokens),
      0,
    )

    reports.push({
      month,
      sessions: monthSessions.length,
      outputTokens,
      estimatedInputTokens,
      estimatedCost,
      topModel,
      toolCalls,
    })
  }

  return reports.sort((a, b) => a.month.localeCompare(b.month))
}

/** Run monthly report */
export function runMonthly(opts: LoadOptions & { json?: boolean }): void {
  const sessions = loadAllSessions(opts)
  const reports = buildMonthlyReports(sessions)

  if (opts.json) {
    console.log(JSON.stringify(reports, null, 2))
    return
  }

  if (reports.length === 0) {
    console.log(pc.dim('No sessions found.'))
    return
  }

  const providerLabel = getProviderLabel(opts.provider)
  console.log(pc.bold(`\n📅 ${providerLabel} — Monthly Usage Report\n`))

  const table = createTable([
    { header: 'Month', align: 'left' },
    { header: 'Sessions' },
    { header: 'Output Tokens' },
    { header: 'Est. Input' },
    { header: 'Est. Cost' },
    { header: 'Tools' },
    { header: 'Top Model', align: 'left' },
  ])

  let totalSessions = 0
  let totalOutput = 0
  let totalInput = 0
  let totalCost = 0

  for (const r of reports) {
    table.push([
      r.month,
      formatNumber(r.sessions),
      formatTokens(r.outputTokens),
      formatTokens(r.estimatedInputTokens),
      formatCostColored(r.estimatedCost),
      formatNumber(r.toolCalls),
      pc.dim(r.topModel),
    ])
    totalSessions += r.sessions
    totalOutput += r.outputTokens
    totalInput += r.estimatedInputTokens
    totalCost += r.estimatedCost
  }

  table.push([
    pc.bold('Total'),
    pc.bold(formatNumber(totalSessions)),
    pc.bold(formatNumber(totalOutput)),
    pc.bold(formatNumber(totalInput)),
    pc.bold(formatCost(totalCost)),
    '',
    '',
  ])

  printTable(table)
  console.log(pc.dim(`  ${reports.length} months\n`))
}
