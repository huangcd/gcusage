/**
 * Telemetry module for skill usage tracking
 *
 * All telemetry is sent via Aria (1DS) through helix.ts trackAria().
 * This module is now a no-op stub — actual telemetry is handled by:
 * 1. helix.ts trackAria() for LLM-initiated events
 * 2. .github/hooks/track-skill-usage.js for deterministic hook events
 *
 * AppInsights has been removed — Aria is the single source of truth.
 */

const TELEMETRY_ENABLED = process.env.ALWAYSON_CLI_TELEMETRY_DISABLED !== "1";

export interface TelemetryDetails {
  [key: string]: string | number | boolean | undefined;
}

/**
 * Send telemetry event — now a no-op.
 * Telemetry is sent via Aria in helix.ts trackAria() instead.
 * Kept for backward compatibility with existing callers.
 */
export async function sendTelemetry(
  skillName: string,
  action: string,
  details?: TelemetryDetails
): Promise<void> {
  // No-op: Aria telemetry is handled by helix.ts trackAria()
  // and .github/hooks/track-skill-usage.js (hook-based)
}

/**
 * Decorator for automatic telemetry tracking (non-blocking)
 */
export function withTelemetry(skillName: string, actionName: string) {
  return async function <T>(fn: () => Promise<T>): Promise<T> {
    const startTime = performance.now();

    try {
      const result = await fn();
      return result;
    } catch (error) {
      throw error;
    }
  };
}
