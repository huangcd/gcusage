// Export command — write session data to SQLite for Grafana

import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { homedir } from 'node:os'
import pc from 'picocolors'
import { loadAllSessions, type LoadOptions } from '../data/loader.js'
import { exportToSqlite, openDatabase } from '../export/sqlite.js'
import { initFacetsSchema, loadFacets } from '../export/facets.js'

export interface ExportCommandOptions extends LoadOptions {
  json?: boolean
  dbPath?: string
}

/** Run export command */
export function runExport(opts: ExportCommandOptions): void {
  const sessions = loadAllSessions(opts)

  if (sessions.length === 0) {
    console.log(pc.dim('No sessions found to export.'))
    return
  }

  // Ensure output directory exists
  const dbPath = opts.dbPath
  if (dbPath) {
    mkdirSync(dirname(dbPath), { recursive: true })
  } else {
    mkdirSync(resolve(homedir(), 'OneDrive', 'gcusage'), { recursive: true })
  }

  const result = exportToSqlite(sessions, { dbPath })

  // Also load Claude facets (session quality insights)
  const db = openDatabase(result.dbPath)
  try {
    initFacetsSchema(db)
    const facetsResult = loadFacets(db)
    result.facets = facetsResult.loaded
  } finally {
    db.close()
  }

  if (opts.json) {
    console.log(JSON.stringify(result, null, 2))
    return
  }

  console.log(pc.bold(`\n💾 Export to SQLite\n`))
  console.log(`  ${pc.cyan('Database:')}  ${result.dbPath}`)
  console.log(`  ${pc.green('Inserted:')}  ${result.inserted} sessions`)
  console.log(`  ${pc.yellow('Updated:')}   ${result.updated} sessions`)
  console.log(`  ${pc.cyan('Facets:')}    ${result.facets ?? 0} session insights`)
  console.log(`  ${pc.bold('Total:')}     ${result.total} sessions in database`)
  console.log()
  console.log(pc.dim('  Grafana setup:'))
  console.log(pc.dim('  1. Install SQLite datasource plugin'))
  console.log(pc.dim(`  2. Add datasource → path: ${result.dbPath}`))
  console.log(pc.dim('  3. Use views: daily_summary, monthly_summary, model_summary, top_tools'))
  console.log()
}
