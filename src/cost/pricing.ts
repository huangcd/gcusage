// Model pricing table — per million tokens (USD)
// Sources: GitHub Copilot pricing, public model pricing pages
// Last updated: 2026-03

export interface ModelPricing {
  inputPerMillion: number
  outputPerMillion: number
  cacheReadPerMillion?: number
  cacheWritePerMillion?: number
  isPremium: boolean
}

/**
 * Known model pricing. Keys are normalized model IDs.
 * GitHub Copilot uses premium request multipliers — these are estimated API-equivalent costs.
 */
const PRICING: Record<string, ModelPricing> = {
  // Claude models (with prompt caching rates)
  'claude-opus-4.6-1m': { inputPerMillion: 15, outputPerMillion: 75, cacheReadPerMillion: 1.5, cacheWritePerMillion: 18.75, isPremium: true },
  'claude-opus-4.6': { inputPerMillion: 15, outputPerMillion: 75, cacheReadPerMillion: 1.5, cacheWritePerMillion: 18.75, isPremium: true },
  'claude-opus-4.5': { inputPerMillion: 15, outputPerMillion: 75, cacheReadPerMillion: 1.5, cacheWritePerMillion: 18.75, isPremium: true },
  'claude-sonnet-4.6': { inputPerMillion: 3, outputPerMillion: 15, cacheReadPerMillion: 0.3, cacheWritePerMillion: 3.75, isPremium: false },
  'claude-sonnet-4.5': { inputPerMillion: 3, outputPerMillion: 15, cacheReadPerMillion: 0.3, cacheWritePerMillion: 3.75, isPremium: false },
  'claude-sonnet-4': { inputPerMillion: 3, outputPerMillion: 15, cacheReadPerMillion: 0.3, cacheWritePerMillion: 3.75, isPremium: false },
  'claude-haiku-4.5': { inputPerMillion: 0.8, outputPerMillion: 4, cacheReadPerMillion: 0.08, cacheWritePerMillion: 1, isPremium: false },

  // GPT models
  'gpt-5.4': { inputPerMillion: 2.5, outputPerMillion: 10, isPremium: false },
  'gpt-5.4-mini': { inputPerMillion: 0.3, outputPerMillion: 1.25, isPremium: false },
  'gpt-5.2': { inputPerMillion: 2.5, outputPerMillion: 10, isPremium: false },
  'gpt-5.1': { inputPerMillion: 2.5, outputPerMillion: 10, isPremium: false },
  'gpt-5.1-codex': { inputPerMillion: 2.5, outputPerMillion: 10, isPremium: false },
  'gpt-5.1-codex-max': { inputPerMillion: 2.5, outputPerMillion: 10, isPremium: true },
  'gpt-5-mini': { inputPerMillion: 0.3, outputPerMillion: 1.25, isPremium: false },
  'gpt-4.1': { inputPerMillion: 2, outputPerMillion: 8, isPremium: false },

  // Gemini models
  'gemini-3-pro-preview': { inputPerMillion: 1.25, outputPerMillion: 10, isPremium: false },

  // Fallback for unknown models
  '_default': { inputPerMillion: 3, outputPerMillion: 15, isPremium: false },
}

/** Get pricing for a model, falling back to default */
export function getModelPricing(model: string): ModelPricing {
  const normalized = model.toLowerCase().trim()
  return PRICING[normalized] ?? PRICING['_default']
}

/** Estimate cost in USD (cache-aware for Claude Code) */
export function calculateCost(
  model: string,
  outputTokens: number,
  estimatedInputTokens: number,
  cacheReadTokens?: number,
  cacheCreationTokens?: number,
): number {
  const pricing = getModelPricing(model)
  const outputCost = (outputTokens / 1_000_000) * pricing.outputPerMillion

  if (cacheReadTokens || cacheCreationTokens) {
    // Cache-aware pricing: subtract cache tokens from input, price separately
    const directInput = Math.max(0, estimatedInputTokens - (cacheReadTokens ?? 0) - (cacheCreationTokens ?? 0))
    const inputCost = (directInput / 1_000_000) * pricing.inputPerMillion
    const cacheReadCost = ((cacheReadTokens ?? 0) / 1_000_000) * (pricing.cacheReadPerMillion ?? pricing.inputPerMillion * 0.1)
    const cacheWriteCost = ((cacheCreationTokens ?? 0) / 1_000_000) * (pricing.cacheWritePerMillion ?? pricing.inputPerMillion * 1.25)
    return inputCost + cacheReadCost + cacheWriteCost + outputCost
  }

  const inputCost = (estimatedInputTokens / 1_000_000) * pricing.inputPerMillion
  return inputCost + outputCost
}

/**
 * Estimate input tokens from user message content.
 * Rough heuristic: ~4 characters per token for English/code.
 */
export function estimateInputTokens(contentLength: number): number {
  return Math.ceil(contentLength / 4)
}

/** Get all known model names */
export function getKnownModels(): string[] {
  return Object.keys(PRICING).filter(k => k !== '_default')
}
