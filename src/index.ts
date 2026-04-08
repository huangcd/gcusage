#!/usr/bin/env node
// gcusage — AI Coding Agent Usage Tracker
// 100% offline — reads only local data from ~/.copilot/ and ~/.claude/

import { Command } from 'commander'
import pc from 'picocolors'
import { runDaily } from './commands/daily.js'
import { runMonthly } from './commands/monthly.js'
import { runSession } from './commands/session.js'
import { runModels } from './commands/models.js'
import { runExport } from './commands/export.js'
import { runSync } from './commands/sync.js'
import { parseDate } from './ui/format.js'
import type { LoadOptions, Provider } from './data/loader.js'

const VERSION = '0.2.0'

const PROVIDER_LABELS: Record<Provider, string> = {
  copilot: 'GitHub Copilot CLI',
  claude: 'Claude Code',
  all: 'GitHub Copilot CLI + Claude Code',
}

const PROVIDER_DIRS: Record<Provider, string> = {
  copilot: '~/.copilot/',
  claude: '~/.claude/',
  all: '~/.copilot/ + ~/.claude/',
}

function makeOpts(cmd: Command): LoadOptions & { json?: boolean } {
  const parent = cmd.parent ?? cmd
  const opts = parent.opts()
  const provider = (opts.provider ?? 'all') as Provider
  return {
    provider,
    since: opts.since ? parseDate(opts.since) : undefined,
    until: opts.until ? parseDate(opts.until) : undefined,
    json: opts.json ?? false,
  }
}

const program = new Command()
  .name('gcusage')
  .description('📊 AI coding agent usage tracker — analyze token usage and costs from local data')
  .version(VERSION)
  .option('--since <date>', 'Filter sessions since date (YYYYMMDD or YYYY-MM-DD)')
  .option('--until <date>', 'Filter sessions until date (YYYYMMDD or YYYY-MM-DD)')
  .option('-p, --provider <provider>', 'Data source: copilot, claude, or all (default: all)')
  .option('--json', 'Output as JSON')
  .action((_, cmd) => {
    // Default command: daily
    runDaily(makeOpts(cmd))
  })

program
  .command('daily')
  .description('Daily token usage and cost report')
  .action((_, cmd) => runDaily(makeOpts(cmd)))

program
  .command('monthly')
  .description('Monthly aggregated report')
  .action((_, cmd) => runMonthly(makeOpts(cmd)))

program
  .command('session')
  .description('Per-session breakdown (most recent first)')
  .action((_, cmd) => runSession(makeOpts(cmd)))

program
  .command('models')
  .description('Per-model usage distribution and cost')
  .action((_, cmd) => runModels(makeOpts(cmd)))

program
  .command('export')
  .description('Export to SQLite database for Grafana')
  .option('-o, --output <path>', 'Output database path (default: ~/.gcusage/usage.db)')
  .action((cmdOpts, cmd) => {
    const opts = makeOpts(cmd)
    runExport({ ...opts, dbPath: cmdOpts.output })
  })

program
  .command('sync')
  .description('Export + sync readonly copy for Grafana (one-step refresh)')
  .option('-o, --output <path>', 'Output database path (default: ~/.gcusage/usage.db)')
  .action((cmdOpts, cmd) => {
    const opts = makeOpts(cmd)
    runSync({ ...opts, dbPath: cmdOpts.output })
  })

// Header
const argv: string[] = process.argv
const providerArg = argv.find((_: string, i: number, a: string[]) => a[i - 1] === '-p' || a[i - 1] === '--provider') ?? 'all'
const provider = (['copilot', 'claude', 'all'].includes(providerArg) ? providerArg : 'all') as Provider
const label = PROVIDER_LABELS[provider]
const dirs = PROVIDER_DIRS[provider]

console.log(pc.bold(pc.cyan(`\n🧬 gcusage v${VERSION}`) + pc.dim(` — ${label} Usage Tracker`)))
console.log(pc.dim(`   100% offline • reads ${dirs} local data only\n`))

program.parse()
