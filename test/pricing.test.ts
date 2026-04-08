import { describe, it, expect } from 'vitest'
import { calculateCost, estimateInputTokens, getModelPricing } from '../src/cost/pricing'

describe('pricing', () => {
  it('returns known pricing for claude-opus-4.6-1m', () => {
    const p = getModelPricing('claude-opus-4.6-1m')
    expect(p.inputPerMillion).toBe(15)
    expect(p.outputPerMillion).toBe(75)
    expect(p.isPremium).toBe(true)
  })

  it('returns default pricing for unknown models', () => {
    const p = getModelPricing('some-future-model')
    expect(p.inputPerMillion).toBe(3)
    expect(p.outputPerMillion).toBe(15)
  })

  it('calculates cost correctly', () => {
    // 1000 output tokens of claude-opus-4.6-1m at $75/M = $0.075
    const cost = calculateCost('claude-opus-4.6-1m', 1000, 0)
    expect(cost).toBeCloseTo(0.075, 4)
  })

  it('calculates cost with input + output', () => {
    // 1M input at $15/M + 1M output at $75/M = $90
    const cost = calculateCost('claude-opus-4.6-1m', 1_000_000, 1_000_000)
    expect(cost).toBeCloseTo(90, 1)
  })

  it('estimates input tokens from content length', () => {
    expect(estimateInputTokens(400)).toBe(100)
    expect(estimateInputTokens(0)).toBe(0)
    expect(estimateInputTokens(3)).toBe(1)
  })
})

describe('format helpers', () => {
  it('parseDate handles YYYYMMDD', async () => {
    const { parseDate } = await import('../src/ui/format')
    const d = parseDate('20260315')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(2)
    expect(d.getDate()).toBe(15)
  })

  it('parseDate handles YYYY-MM-DD', async () => {
    const { parseDate } = await import('../src/ui/format')
    const d = parseDate('2026-03-15')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(2)
    expect(d.getDate()).toBe(15)
  })
})
