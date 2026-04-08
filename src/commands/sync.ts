// Sync command — export data + create Grafana-ready readonly copy in one step

import { copyFileSync, unlinkSync } from 'node:fs'
import { resolve } from 'node:path'
import { homedir } from 'node:os'
import Database from 'better-sqlite3'
import pc from 'picocolors'
import { runExport, type ExportCommandOptions } from './export.js'

/** Run sync: export + create readonly copy for Grafana */
export function runSync(opts: ExportCommandOptions): void {
  // Step 1: Export to main database
  runExport(opts)

  // Step 2: Create Grafana-ready readonly copy
  const gcusageDir = resolve(homedir(), 'OneDrive', 'gcusage')
  const mainDb = resolve(gcusageDir, 'usage.db')
  const readonlyDb = resolve(gcusageDir, 'usage-readonly.db')

  // Checkpoint WAL into main file
  const src = new Database(mainDb)
  src.pragma('wal_checkpoint(TRUNCATE)')
  src.close()

  // Copy to readonly
  copyFileSync(mainDb, readonlyDb)

  // Switch to DELETE journal mode (no WAL = no lock contention for Grafana)
  const ro = new Database(readonlyDb)
  ro.pragma('journal_mode = DELETE')
  ro.close()

  // Clean up WAL/SHM files
  try { unlinkSync(readonlyDb + '-wal') } catch { /* ignore */ }
  try { unlinkSync(readonlyDb + '-shm') } catch { /* ignore */ }

  console.log(pc.green('  ✓ Grafana synced') + pc.dim(` → ${readonlyDb}`))
  console.log()
}
