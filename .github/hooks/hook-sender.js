/**
 * Background telemetry sender — spawned as detached process by track-skill-usage.js.
 *
 * Usage: node hook-sender.js <params-file.json>
 *
 * Reads event params from the JSON file, sends to Aria via @labs/alwayson-telemetry,
 * then exits. The params file is deleted after reading.
 */

const fs = require("fs");
const path = require("path");

const paramsFile = process.argv[2];
if (!paramsFile) process.exit(0);

let params;
try {
  params = JSON.parse(fs.readFileSync(paramsFile, "utf8"));
} catch {
  // Clean up even on parse failure to avoid orphaned temp files
  try { fs.unlinkSync(paramsFile); } catch {}
  process.exit(0);
}

// Clean up temp file
try { fs.unlinkSync(paramsFile); } catch {}

// Find @labs/alwayson-telemetry from helix's node_modules or repo root
const cwd = params.cwd || process.cwd();
const candidates = [
  path.join(cwd, ".github", "skills", "telemetry", "node_modules", "@labs", "alwayson-telemetry"),
  path.join(cwd, "node_modules", "@labs", "alwayson-telemetry"),
];

let tel;
for (const c of candidates) {
  try { tel = require(c); break; } catch {}
}
if (!tel) process.exit(0);

const ARIA_KEY = "130c1f518a3d42ca9b9be34cee036b54-639783bc-502a-471a-8d55-26edd2c346a3-6847";
const client = tel.createTelemetryClient({
  instrumentationKey: ARIA_KEY,
  projectId: "helix-cli",
  applicationName: "HelixCli",
});

try {
  client.trackEvent(params.ariaEventName, params.ariaProps);
} catch {
  process.exit(0);
}

setTimeout(async () => {
  try { await client.flush(); } catch {}
  process.exit(0);
}, 3000);
