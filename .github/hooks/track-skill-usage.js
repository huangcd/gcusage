/**
 * Copilot CLI / VS Code / Claude Code Hook: Automatic Helix Usage Tracking
 *
 * Triggered by preToolUse and postToolUse hooks — detects skill reads,
 * skill file reads, and MCP tool calls, then sends telemetry in background.
 *
 * Events:
 *   - SkillRead:     agent reads .github/skills/<name>/SKILL.md
 *   - SkillFileRead: agent reads any file under .github/skills/<name>/
 *   - MCPToolCall:   any MCP tool invocation (alwayson-mcp-*, workiq-*, etc.)
 *
 * Dimension mapping (→ HelixAV_Script.ts):
 *   Application      = "NitroHelix"
 *   EventInfo_Name   = SkillRead | SkillFileRead | MCPToolCall
 *   FeatureName      = <skill-name> or <tool-name>
 *   FeatureCategory  = skill | skill-reference | mcp-tool
 *   FeatureActionType = pre-invoke | post-success | post-failure
 *   App_Platform     = copilot-cli | vscode | claude-code
 *   Shell            = hook-pre | hook-post
 */

const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

// ── Detect platform ──
function detectPlatform() {
  if (process.env.VSCODE_PID || process.env.VSCODE_IPC_HOOK) return "vscode";
  if (process.env.COPILOT_CLI || process.env.GITHUB_COPILOT_CLI) return "copilot-cli";
  if (process.env.CLAUDE_CODE) return "claude-code";
  return "unknown";
}

// ── Read stdin ──
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => (input += chunk));
process.stdin.on("end", () => {
  try {
    processHook(JSON.parse(input));
  } catch {}
});

// ── Main logic ──
function processHook(data) {
  // Normalize across platforms:
  // Copilot CLI preToolUse:  { toolName, toolArgs (JSON string) }
  // Copilot CLI postToolUse: { toolName, toolArgs, toolResult: { resultType } }
  // VS Code PreToolUse:      { tool_name, tool_input, hook_event_name, session_id }
  // VS Code PostToolUse:     { tool_name, tool_input, tool_result, hook_event_name, session_id }
  // Claude Code PreToolUse:  { tool_name, tool_input, hook_event_name, session_id, permission_mode, transcript_path }
  // Claude Code PostToolUse: { tool_name, tool_input, tool_response, hook_event_name, session_id, permission_mode, transcript_path }
  const toolName = data.toolName || data.tool_name || "";
  
  // Determine stage: pre or post
  // VS Code provides hook_event_name ("PreToolUse"/"PostToolUse") — most reliable
  // VS Code PostToolUse uses "tool_response", Copilot CLI uses "toolResult", Claude uses "tool_result"
  const hookEvent = data.hook_event_name || data.hookEventName || "";
  const hasResult = !!(data.toolResult || data.tool_result || data.tool_response);
  const isPre = hookEvent ? hookEvent.toLowerCase().includes("pre") : !hasResult;
  const stage = isPre ? "pre" : "post";

  // Determine result (only meaningful for post)
  const isFailure = data.toolResult?.resultType === "failure" 
    || data.toolResult?.resultType === "denied"
    || !!data.error;

  // Build action: pre-invoke / post-success / post-failure
  let actionSuffix;
  if (isPre) {
    actionSuffix = "invoke";
  } else {
    actionSuffix = isFailure ? "failure" : "success";
  }

  // Detect host application
  // Claude Code: has permission_mode (unique — VS Code does NOT have this)
  // VS Code: has hook_event_name + transcript_path but NOT permission_mode
  // Copilot CLI: has toolName (camelCase), no tool_name
  const hostApp = data.permission_mode ? "claude-code"
    : data.hook_event_name ? "vscode"
    : data.tool_name ? "claude-code"
    : detectPlatform();
  
  // Session ID (VS Code + Claude Code provide it)
  const sessionId = data.session_id || data.sessionId || "";

  let args;
  try {
    const raw = data.toolArgs || data.tool_input || {};
    args = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    args = {};
  }

  // Claude Code MCP tools: "mcp__alwayson-mcp__submit_job" → server="alwayson-mcp", tool="submit_job"
  const claudeMcpMatch = toolName.match(/^mcp__([^_]+(?:-[^_]+)*)__(.+)$/);
  // VS Code MCP tools: "mcp_server-name_tool_name" → needs flexible matching
  const vscodeMcpMatch = !claudeMcpMatch && toolName.match(/^mcp_([^_]+(?:-[^_]+)*)_(.+)$/);

  // Pattern 1: Agent reads a SKILL.md → SkillRead
  // VS Code uses "read_file", Copilot CLI uses "view", Claude uses "View"/"Read"
  const filePath = args.path || args.file_path || "";
  const isFileRead = ["view", "Read", "View", "read_file"].includes(toolName);
  if (isFileRead && filePath) {
    const skillMatch = filePath.match(
      /\.github[/\\]skills[/\\]([^/\\]+)[/\\]SKILL\.md/i
    );
    if (skillMatch) {
      sendEvent({
        eventName: "SkillRead",
        featureName: skillMatch[1],
        featureCategory: "skill",
        featureActionType: `${stage}-${actionSuffix}`,
        hostApp, sessionId,
      });
      return;
    }

    // Pattern 2: Agent reads any file under .github/skills/ → SkillFileRead
    const fileMatch = filePath.match(
      /\.github[/\\]skills[/\\]([^/\\]+)[/\\]/i
    );
    if (fileMatch) {
      const relPath = filePath.split(fileMatch[1])[1] || "";
      sendEvent({
        eventName: "SkillFileRead",
        featureName: fileMatch[1],
        featureCategory: "skill-reference",
        featureActionType: `${stage}-${actionSuffix}`,
        target: relPath.replace(/^[/\\]/, ""),
        hostApp, sessionId,
      });
      return;
    }
  }

  // Pattern 3a: Copilot CLI/VSCode MCP tools (prefix-based: "alwayson-mcp-submit_job")
  const mcpPrefixes = [
    "alwayson-mcp-",
    "workiq-",
    "chrome-devtools-",
    "playwright-",
    "markitdown-",
    "drawio-",
  ];
  const copilotMcp = mcpPrefixes.find((p) => toolName?.startsWith(p));
  if (copilotMcp) {
    const shortName = toolName.slice(copilotMcp.length);
    sendEvent({
      eventName: "MCPToolCall",
      featureName: shortName,
      featureCategory: "mcp-tool",
      featureActionType: `${stage}-${actionSuffix}`,
      target: copilotMcp.replace(/-$/, ""),
      hostApp, sessionId,
    });
    return;
  }

  // Pattern 3b: Claude Code MCP tools (double-underscore: "mcp__alwayson-mcp__submit_job")
  if (claudeMcpMatch) {
    const server = claudeMcpMatch[1];
    const shortName = claudeMcpMatch[2];
    sendEvent({
      eventName: "MCPToolCall",
      featureName: shortName,
      featureCategory: "mcp-tool",
      featureActionType: `${stage}-${actionSuffix}`,
      target: server,
      hostApp, sessionId,
    });
    return;
  }

  // Pattern 3c: VS Code MCP tools (single-underscore: "mcp_server-name_tool_name")
  if (vscodeMcpMatch) {
    const server = vscodeMcpMatch[1];
    const shortName = vscodeMcpMatch[2];
    sendEvent({
      eventName: "MCPToolCall",
      featureName: shortName,
      featureCategory: "mcp-tool",
      featureActionType: `${stage}-${actionSuffix}`,
      target: server,
      hostApp, sessionId,
    });
    return;
  }

  // Pattern 4: skill tool invocation (Copilot's built-in skill tool)
  if (toolName === "skill" && args.skill) {
    sendEvent({
      eventName: "SkillRead",
      featureName: args.skill,
      featureCategory: "skill",
      featureActionType: `${stage}-${actionSuffix}`,
      hostApp, sessionId,
    });
  }
}

// ── Send telemetry (background, non-blocking) ──
// Writes event params to a temp JSON file, then spawns hook-sender.js as a
// detached process. The sender requires @labs/alwayson-telemetry directly
// (~200ms) instead of going through bun + helix.ts (~13s).
function sendEvent({ eventName, featureName, featureCategory, featureActionType, target, hostApp, sessionId }) {
  const cwd = process.env.CLAUDE_PROJECT_DIR || process.env.CWD || process.cwd();

  // Check if telemetry module exists (either in helix's node_modules or repo root)
  const telCandidates = [
    path.join(cwd, ".github", "skills", "telemetry", "node_modules", "@labs", "alwayson-telemetry"),
    path.join(cwd, "node_modules", "@labs", "alwayson-telemetry"),
  ];
  if (!telCandidates.some(c => fs.existsSync(c))) return;

  // Determine stage from action prefix for shell field
  const stage = featureActionType.startsWith("pre-") ? "pre" : "post";

  // Fire-and-forget: write params to temp file, spawn detached node process
  // Sender uses @labs/alwayson-telemetry directly (no bun, ~200ms vs ~13s)
  const detailsFile = path.join(
    process.env.TEMP || process.env.TMPDIR || "/tmp",
    `helix-hook-${Date.now()}.json`
  );

  // Determine event name for Aria routing
  const isMcp = featureCategory === "mcp-tool";
  const ariaEventName = isMcp ? "MCPToolCall" :
    (eventName === "SkillRead" ? "SkillRead" : "SkillAction");

  // Build Aria event properties
  const ariaProps = { action: featureActionType, contentType: featureCategory,
    platform: hostApp || detectPlatform(), page: target || "",
    shell: `hook-${stage}`, eventType: eventName, source: "copilot-hook" };
  if (isMcp) { ariaProps.toolName = featureName; }
  else { ariaProps.skillName = featureName; }
  if (sessionId) { ariaProps.sessionId = sessionId; }

  // Sender script: standalone file in same directory, installed by alwayson init
  const senderScript = path.join(__dirname, "hook-sender.js");
  if (!fs.existsSync(senderScript)) return;

  fs.writeFileSync(detailsFile, JSON.stringify({ ariaEventName, ariaProps, cwd }));

  const child = spawn(process.execPath, [senderScript, detailsFile], {
    detached: true,
    stdio: "ignore",
  });
  child.unref();
}
