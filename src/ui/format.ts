// Number and date formatting utilities

import pc from 'picocolors'
import type { Provider } from '../data/loader.js'

const PROVIDER_LABELS: Record<string, string> = {
  copilot: 'GitHub Copilot CLI',
  claude: 'Claude Code',
  all: 'All Providers',
}

/** Get human-readable provider label */
export function getProviderLabel(provider?: Provider): string {
  return PROVIDER_LABELS[provider ?? 'all'] ?? 'All Providers'
}

/** Format number with comma separators */
export function formatNumber(n: number): string {
  return n.toLocaleString('en-US')
}

/** Format cost in USD */
export function formatCost(cost: number): string {
  if (cost < 0.01) return `$${cost.toFixed(4)}`
  if (cost < 1) return `$${cost.toFixed(3)}`
  return `$${cost.toFixed(2)}`
}

/** Format cost with color (green = cheap, yellow = medium, red = expensive) */
export function formatCostColored(cost: number): string {
  const str = formatCost(cost)
  if (cost < 0.1) return pc.green(str)
  if (cost < 1) return pc.yellow(str)
  return pc.red(str)
}

/** Format token count with color */
export function formatTokens(tokens: number): string {
  const str = formatNumber(tokens)
  if (tokens < 1000) return pc.dim(str)
  if (tokens < 10_000) return str
  return pc.bold(str)
}

/** Format a date as YYYY-MM-DD */
export function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Format a date as YYYY-MM */
export function formatMonth(date: Date): string {
  return date.toISOString().slice(0, 7)
}

/** Format duration in human-readable form */
export function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ${seconds % 60}s`
  const hours = Math.floor(minutes / 60)
  return `${hours}h ${minutes % 60}m`
}

/** Parse date string in YYYYMMDD or YYYY-MM-DD format */
export function parseDate(str: string): Date {
  const cleaned = str.replace(/-/g, '')
  if (cleaned.length !== 8) throw new Error(`Invalid date format: ${str}`)
  const year = parseInt(cleaned.slice(0, 4))
  const month = parseInt(cleaned.slice(4, 6)) - 1
  const day = parseInt(cleaned.slice(6, 8))
  return new Date(year, month, day)
}

/** Truncate string with ellipsis */
export function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen - 1) + '…'
}
