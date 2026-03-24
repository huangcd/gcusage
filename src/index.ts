#!/usr/bin/env node
// gcusage — GitHub Copilot CLI Usage Tracker
// 100% offline — reads only local data from ~/.copilot/

import { Command } from 'commander'
import pc from 'picocolors'
import { runDaily } from './commands/daily.js'
import { runMonthly } from './commands/monthly.js'
import { runSession } from './commands/session.js'
import { runModels } from './commands/models.js'
import { parseDate } from './ui/format.js'
import type { LoadOptions } from './data/loader.js'

const VERSION = '0.1.0'

function makeOpts(cmd: Command): LoadOptions & { json?: boolean } {
  const parent = cmd.parent ?? cmd
  const opts = parent.opts()
  return {
    since: opts.since ? parseDate(opts.since) : undefined,
    until: opts.until ? parseDate(opts.until) : undefined,
    json: opts.json ?? false,
  }
}

const program = new Command()
  .name('gcusage')
  .description('📊 GitHub Copilot CLI usage tracker — analyze token usage and costs from local data')
  .version(VERSION)
  .option('--since <date>', 'Filter sessions since date (YYYYMMDD or YYYY-MM-DD)')
  .option('--until <date>', 'Filter sessions until date (YYYYMMDD or YYYY-MM-DD)')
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

// Header
console.log(pc.bold(pc.cyan(`\n🧬 gcusage v${VERSION}`) + pc.dim(' — GitHub Copilot CLI Usage Tracker')))
console.log(pc.dim('   100% offline • reads ~/.copilot/ local data only\n'))

program.parse()
