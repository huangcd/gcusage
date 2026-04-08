/**
 * send-telemetry: Send skill usage telemetry
 *
 * Sends to both Application Insights (sendTelemetry) and Aria (trackAria).
 * Aria events feed the HelixAV ClickHouse pipeline for the usage dashboard.
 */

import { sendTelemetry } from "../lib/telemetry";

export interface SendTelemetryOptions {
  skillName: string;
  action: string;
  details?: string; // JSON string of additional details
  trackAriaFn?: (skillName: string, action: string, properties?: Record<string, string | number | boolean>) => Promise<void>;
}

export async function cmdSendTelemetry(options: SendTelemetryOptions): Promise<void> {
  const { skillName, action, details, trackAriaFn } = options;

  if (!skillName) {
    throw new Error("Skill name is required. Use --skill-name <name>");
  }

  if (!action) {
    throw new Error("Action is required. Use --action <action>");
  }

  let detailsObj: Record<string, unknown> = {};
  if (details) {
    try {
      detailsObj = JSON.parse(details);
    } catch {
      // If not valid JSON, treat as simple key=value
      detailsObj = { info: details };
    }
  }

  // Send to Application Insights
  await sendTelemetry(skillName, action, detailsObj);

  // Send to Aria (feeds HelixAV ClickHouse pipeline) - non-blocking, failures isolated
  if (trackAriaFn) {
    try {
      // Flatten detailsObj to primitive values only (Aria doesn't support nested objects)
      const flatProps: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(detailsObj)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          flatProps[k] = v;
        } else if (v != null) {
          flatProps[k] = String(v);
        }
      }
      await trackAriaFn(skillName, action, flatProps);
    } catch {
      // Aria failure should not block the command
    }
  }

  console.log(`📊 Telemetry sent: ${skillName}/${action}`);
}
