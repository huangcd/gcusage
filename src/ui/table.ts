// Table rendering utilities

import Table from 'cli-table3'
import pc from 'picocolors'

export interface TableColumn {
  header: string
  align?: 'left' | 'center' | 'right'
}

export function createTable(columns: TableColumn[]): Table.Table {
  return new Table({
    head: columns.map(c => pc.bold(pc.cyan(c.header))),
    colAligns: columns.map(c => c.align ?? 'right'),
    style: {
      head: [],
      border: [],
    },
  })
}

export function printTable(table: Table.Table): void {
  console.log(table.toString())
}
