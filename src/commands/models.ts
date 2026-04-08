// Models report command — per-model breakdown

import pc from 'picocolors'
import { loadAllSessions, type LoadOptions, type Provider } from '../data/loader.js'
import { calculateCost } from '../cost/pricing.js'
import { createTable, printTable } from '../ui/table.js'
import {
  formatNumber,
  formatCost,
  formatCostColored,
  formatTokens,
  getProviderLabel,
} from '../ui/format.js'
import type { ModelReport, SessionData } from '../data/types.js'

/** Build model reports from session data */
export function buildModelReports(sessions: SessionData[]): ModelReport[] {
  const byModel = new Map<string, SessionData[]>()

  for (const s of sessions) {
    const arr = byModel.get(s.model) ?? []
    arr.push(s)
    byModel.set(s.model, arr)
  }

  const reports: ModelReport[] = []
  for (const [model, modelSessions] of byModel) {
    let outputTokens = 0
    let estimatedInputTokens = 0
    let messages = 0

    for (const s of modelSessions) {
      outputTokens += s.outputTokens
      estimatedInputTokens += s.estimatedInputTokens
      messages += s.assistantMessages
    }

    const estimatedCost = modelSessions.reduce(
      (sum, s) => sum + calculateCost(s.model, s.outputTokens, s.estimatedInputTokens, s.cacheReadTokens, s.cacheCreationTokens),
      0,
    )

    reports.push({
      model,
      sessions: modelSessions.length,
      messages,
      outputTokens,
      estimatedInputTokens,
      estimatedCost,
    })
  }

  return reports.sort((a, b) => b.estimatedCost - a.estimatedCost)
}

/** Run models report */
export function runModels(opts: LoadOptions & { json?: boolean }): void {
  const sessions = loadAllSessions(opts)
  const reports = buildModelReports(sessions)

  if (opts.json) {
    console.log(JSON.stringify(reports, null, 2))
    return
  }

  if (reports.length === 0) {
    console.log(pc.dim('No sessions found.'))
    return
  }

  const providerLabel = getProviderLabel(opts.provider)
  console.log(pc.bold(`\n🤖 ${providerLabel} — Model Usage Report\n`))

  const table = createTable([
    { header: 'Model', align: 'left' },
    { header: 'Sessions' },
    { header: 'Messages' },
    { header: 'Output Tokens' },
    { header: 'Est. Input' },
    { header: 'Est. Cost' },
    { header: 'Share' },
  ])

  const totalCost = reports.reduce((sum, r) => sum + r.estimatedCost, 0)
  let totalSessions = 0
  let totalMessages = 0
  let totalOutput = 0
  let totalInput = 0

  for (const r of reports) {
    const share = totalCost > 0 ? (r.estimatedCost / totalCost) * 100 : 0
    const bar = '█'.repeat(Math.round(share / 5)) + '░'.repeat(20 - Math.round(share / 5))

    table.push([
      r.model,
      formatNumber(r.sessions),
      formatNumber(r.messages),
      formatTokens(r.outputTokens),
      formatTokens(r.estimatedInputTokens),
      formatCostColored(r.estimatedCost),
      `${share.toFixed(1)}% ${pc.dim(bar)}`,
    ])
    totalSessions += r.sessions
    totalMessages += r.messages
    totalOutput += r.outputTokens
    totalInput += r.estimatedInputTokens
  }

  table.push([
    pc.bold('Total'),
    pc.bold(formatNumber(totalSessions)),
    pc.bold(formatNumber(totalMessages)),
    pc.bold(formatNumber(totalOutput)),
    pc.bold(formatNumber(totalInput)),
    pc.bold(formatCost(totalCost)),
    '',
  ])

  printTable(table)
  console.log(pc.dim(`  ${reports.length} models\n`))
}
