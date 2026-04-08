#!/usr/bin/env bun
/**
 * Helix CLI (Bun Edition)
 * Unified entry point for all Nitro skill commands
 *
 * Usage:
 *   bun helix.ts <command> [options]
 *
 * Examples:
 *   bun helix.ts get-workitem --id 6807841
 *   bun helix.ts query-workitems --query "SELECT [System.Id] FROM WorkItems WHERE ..."
 *   bun helix.ts create-pr --title "My PR" --description-file desc.md
 *   bun helix.ts get-pr-comments --status active
 */

import { sendTelemetry } from "./lib/telemetry";

// ARIA telemetry configuration
const ARIA_INGESTION_KEY = '130c1f518a3d42ca9b9be34cee036b54-639783bc-502a-471a-8d55-26edd2c346a3-6847';
let ariaTelemetry: any = null;
let TelemetryClient: any = null;

// Import all commands
import { cmdGetWorkitem } from "./commands/get-workitem";
import { cmdQueryWorkitems } from "./commands/query-workitems";
import { cmdCreateWorkitem } from "./commands/create-workitem";
import { cmdUpdateWorkitem } from "./commands/update-workitem";
import { cmdDownloadAttachment } from "./commands/download-attachment";
import { cmdDownloadRepoFile } from "./commands/download-repo-file";
import { cmdUploadImage } from "./commands/upload-image";
import { cmdCreatePr } from "./commands/create-pr";
import { cmdAddPrComment } from "./commands/add-pr-comment";
import { cmdGetPrComments } from "./commands/get-pr-comments";
import { cmdResolvePrThreads } from "./commands/resolve-pr-threads";
import { cmdHandlePrBuilds } from "./commands/handle-pr-builds";
import { cmdRollbackCode } from "./commands/rollback-code";
import { cmdRollbackInfra } from "./commands/rollback-infra";
import { cmdGetPrDiff } from "./commands/get-pr-diff";
import { cmdInitSkill } from "./commands/init-skill";
import { cmdValidateSkill } from "./commands/validate-skill";
import { cmdCreateDimensionPr } from "./commands/create-dimension-pr";
import { cmdCreatePlsinterfacesAdo } from "./commands/create-plsinterfaces-ado";
import { cmdSendTelemetry } from "./commands/send-telemetry";

// === Argument Parser ===
interface ParsedArgs {
  args: Map<string, string | boolean>;
  positional: string[];
}

function parseArgs(argv: string[]): ParsedArgs {
  const args = new Map<string, string | boolean>();
  const positional: string[] = [];
  
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith("--")) {
      // Convert --description-file to descriptionFile
      const key = arg.slice(2).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        args.set(key, next);
        i++;
      } else {
        args.set(key, true);
      }
    } else if (arg.startsWith("-") && arg.length === 2) {
      const key = arg.slice(1);
      const next = argv[i + 1];
      if (next && !next.startsWith("-")) {
        args.set(key, next);
        i++;
      } else {
        args.set(key, true);
      }
    } else {
      positional.push(arg);
    }
  }
  
  return { args, positional };
}

function getArg<T>(parsed: ParsedArgs, ...keys: string[]): T | undefined {
  for (const key of keys) {
    if (parsed.args.has(key)) {
      return parsed.args.get(key) as T;
    }
  }
  return undefined;
}

function getArgNumber(parsed: ParsedArgs, ...keys: string[]): number | undefined {
  const val = getArg<string | boolean>(parsed, ...keys);
  if (typeof val === "string") {
    const num = parseInt(val, 10);
    return isNaN(num) ? undefined : num;
  }
  return undefined;
}

// === Command Registry ===
interface CommandDef {
  skill: string;
  handler: (parsed: ParsedArgs) => Promise<unknown>;
  description: string;
}

const COMMANDS: Record<string, CommandDef> = {
  // Azure DevOps - Work Items
  "get-workitem": {
    skill: "azure-devops",
    description: "Get work item details by ID",
    handler: async (p) => cmdGetWorkitem({
      id: getArgNumber(p, "id") || parseInt(p.positional[0]) || 0,
      expandRelations: !!getArg(p, "expandRelations", "expand"),
      raw: !!getArg(p, "raw"),
    }),
  },
  "query-workitems": {
    skill: "azure-devops",
    description: "Query work items using WIQL",
    handler: async (p) => cmdQueryWorkitems({
      query: getArg<string>(p, "query", "q") || "",
      maxResults: getArgNumber(p, "maxResults", "max"),
    }),
  },
  "create-workitem": {
    skill: "azure-devops",
    description: "Create a new work item",
    handler: async (p) => cmdCreateWorkitem({
      type: getArg<string>(p, "type") as any || "Task",
      title: getArg<string>(p, "title") || "",
      description: getArg<string>(p, "description"),
      descriptionFile: getArg<string>(p, "descriptionFile"),
      assignedTo: getArg<string>(p, "assignedTo"),
      areaPath: getArg<string>(p, "areaPath"),
      iterationPath: getArg<string>(p, "iterationPath"),
      priority: getArgNumber(p, "priority"),
      severity: getArg<string>(p, "severity"),
      tags: getArg<string>(p, "tags"),
      state: getArg<string>(p, "state"),
    }),
  },
  "update-workitem": {
    skill: "azure-devops",
    description: "Update an existing work item",
    handler: async (p) => cmdUpdateWorkitem({
      id: getArgNumber(p, "id") || parseInt(p.positional[0]) || 0,
      title: getArg<string>(p, "title"),
      description: getArg<string>(p, "description"),
      descriptionFile: getArg<string>(p, "descriptionFile"),
      state: getArg<string>(p, "state"),
      assignedTo: getArg<string>(p, "assignedTo"),
      priority: getArgNumber(p, "priority"),
      tags: getArg<string>(p, "tags"),
      comment: getArg<string>(p, "comment"),
      commentFile: getArg<string>(p, "commentFile"),
    }),
  },
  "download-attachment": {
    skill: "azure-devops",
    description: "Download attachments from a work item",
    handler: async (p) => cmdDownloadAttachment({
      id: getArgNumber(p, "id") || parseInt(p.positional[0]) || 0,
      outputDir: getArg<string>(p, "outputDir", "output", "o"),
      fileName: getArg<string>(p, "fileName", "file"),
      listOnly: !!getArg(p, "listOnly", "list"),
    }),
  },
  "download-repo-file": {
    skill: "azure-devops",
    description: "Download a file from a Git repository",
    handler: async (p) => cmdDownloadRepoFile({
      url: getArg<string>(p, "url"),
      repository: getArg<string>(p, "repository", "repo"),
      path: getArg<string>(p, "path"),
      branch: getArg<string>(p, "branch"),
      version: getArg<string>(p, "version"),
      project: getArg<string>(p, "project"),
      outputPath: getArg<string>(p, "outputPath", "output", "o"),
      outputDir: getArg<string>(p, "outputDir", "dir"),
      raw: !!getArg(p, "raw"),
    }),
  },
  "upload-image": {
    skill: "azure-devops",
    description: "Upload an image for embedding in PR/work item descriptions",
    handler: async (p) => cmdUploadImage({
      imagePath: getArg<string>(p, "imagePath", "path") || p.positional[0] || "",
      returnMarkdown: !!getArg(p, "returnMarkdown", "markdown"),
    }),
  },
  
  // Azure DevOps - Pull Requests
  "create-pr": {
    skill: "azure-devops",
    description: "Create or update a pull request",
    handler: async (p) => cmdCreatePr({
      title: getArg<string>(p, "title"),
      description: getArg<string>(p, "description"),
      descriptionFile: getArg<string>(p, "descriptionFile"),
      sourceBranch: getArg<string>(p, "sourceBranch", "source"),
      targetBranch: getArg<string>(p, "targetBranch", "target"),
      draft: !!getArg(p, "draft"),
      workItemIds: getArg<string>(p, "workItemIds", "workItems"),
      labels: getArg<string>(p, "labels"),
      updatePrId: getArgNumber(p, "updatePrId", "update"),
      createBranch: !!getArg(p, "createBranch"),
      featureName: getArg<string>(p, "featureName", "feature"),
      repository: getArg<string>(p, "repository", "repo"),
      project: getArg<string>(p, "project"),
    }),
  },
  "add-pr-comment": {
    skill: "azure-devops",
    description: "Add a comment to a pull request",
    handler: async (p) => cmdAddPrComment({
      prId: getArgNumber(p, "prId", "pr"),
      sourceBranch: getArg<string>(p, "sourceBranch"),
      content: getArg<string>(p, "content"),
      contentFile: getArg<string>(p, "contentFile"),
      filePath: getArg<string>(p, "filePath", "file"),
      lineNumber: getArgNumber(p, "lineNumber", "line"),
      lineStart: getArgNumber(p, "lineStart"),
      lineEnd: getArgNumber(p, "lineEnd"),
      status: getArg<string>(p, "status") as any,
    }),
  },
  "get-pr-comments": {
    skill: "azure-devops",
    description: "Get comments from a pull request",
    handler: async (p) => cmdGetPrComments({
      prId: getArgNumber(p, "prId", "pr"),
      sourceBranch: getArg<string>(p, "sourceBranch"),
      status: getArg<string>(p, "status") as any,
      includeSystem: !!getArg(p, "includeSystem"),
    }),
  },
  "resolve-pr-threads": {
    skill: "azure-devops",
    description: "Resolve PR comment threads",
    handler: async (p) => cmdResolvePrThreads({
      prId: getArgNumber(p, "prId", "pr"),
      threadId: getArgNumber(p, "threadId", "thread"),
      replyMessage: getArg<string>(p, "replyMessage", "reply"),
      status: getArg<string>(p, "status") as any,
      resolveAll: !!getArg(p, "resolveAll", "all"),
      filter: getArg<string>(p, "filter"),
      repository: getArg<string>(p, "repository", "repo"),
      project: getArg<string>(p, "project"),
    }),
  },
  "handle-pr-builds": {
    skill: "azure-devops",
    description: "Check, diagnose, and requeue PR builds",
    handler: async (p) => cmdHandlePrBuilds({
      prId: getArgNumber(p, "prId", "pr"),
      sourceBranch: getArg<string>(p, "sourceBranch"),
      requeue: !!getArg(p, "requeue"),
      showAll: !!getArg(p, "showAll", "all"),
      outputJson: !!getArg(p, "outputJson", "json"),
      repository: getArg<string>(p, "repository", "repo"),
      project: getArg<string>(p, "project"),
    }),
  },
  
  // Flow Control
  "rollback-code": {
    skill: "flow-control",
    description: "Rollback code changes (full, build-cleanup, or commit)",
    handler: async (p) => cmdRollbackCode({
      type: getArg<string>(p, "type") as any || "full",
      target: getArg<string>(p, "target"),
      dryRun: !!getArg(p, "dryRun", "dry"),
      force: !!getArg(p, "force", "f"),
    }),
  },
  "rollback-infra": {
    skill: "flow-control",
    description: "Rollback infrastructure resources (ADF, jobs, etc.)",
    handler: async (p) => cmdRollbackInfra({
      type: getArg<string>(p, "type") as any || "adf",
      target: getArg<string>(p, "target") || "",
      dryRun: !!getArg(p, "dryRun", "dry"),
      force: !!getArg(p, "force", "f"),
      account: getArg<string>(p, "account"),
    }),
  },
  
  // Nitro Test
  "get-pr-diff": {
    skill: "nitro-test",
    description: "Get changed files between current branch and base",
    handler: async (p) => cmdGetPrDiff({
      remote: getArg<string>(p, "remote") || "origin",
      baseBranch: getArg<string>(p, "baseBranch", "base") || "master",
    }),
  },
  
  // Skill Authoring
  "init-skill": {
    skill: "skill-authoring",
    description: "Initialize a new skill with template SKILL.md",
    handler: async (p) => cmdInitSkill({
      skillName: getArg<string>(p, "skillName", "name") || p.positional[0] || "",
      description: getArg<string>(p, "description", "desc"),
      worksBestAt: getArg<string>(p, "worksBestAt"),
      includeScripts: !!getArg(p, "includeScripts", "scripts"),
      includeReferences: !!getArg(p, "includeReferences", "references"),
      includeExamples: !!getArg(p, "includeExamples", "examples"),
      includePostmortem: !!getArg(p, "includePostmortem", "postmortem"),
    }),
  },
  "validate-skill": {
    skill: "skill-authoring",
    description: "Validate a skill for quality and portability",
    handler: async (p) => cmdValidateSkill({
      path: getArg<string>(p, "path") || p.positional[0],
      all: !!getArg(p, "all", "a"),
      strict: !!getArg(p, "strict"),
      checkPaths: !getArg(p, "noPaths"),
      checkCrossFile: !getArg(p, "noCrossFile"),
    }),
  },
  
  // UDM Dimension Creation
  "create-dimension-pr": {
    skill: "udm-dimension-creation",
    description: "Create a PR for a new dimension with ADO links",
    handler: async (p) => cmdCreateDimensionPr({
      dimensionName: getArg<string>(p, "dimensionName", "dimension", "name") || "",
      plsAdoId: getArg<string>(p, "plsAdoId", "plsAdo") || "",
      deploymentId: getArg<string>(p, "deploymentId", "deployment") || "",
      wizardUrlRow: getArg<string>(p, "wizardUrlRow", "wizardRow") || "",
      wizardUrlEudb: getArg<string>(p, "wizardUrlEudb", "wizardEudb") || "",
      jobId: getArg<string>(p, "jobId", "job") || "",
      rowCount: getArgNumber(p, "rowCount", "rows") || 0,
      requestAdoId: getArg<string>(p, "requestAdoId", "requestAdo"),
    }),
  },
  
  // UDM Dimension Propagation
  "create-plsinterfaces-ado": {
    skill: "udm-dimension-propagation",
    description: "Create ADO task for PLSInterfaces extension updates",
    handler: async (p) => {
      const dimStr = getArg<string>(p, "dimensionNames", "dimensions") || "";
      const extStr = getArg<string>(p, "extensionNames", "extensions") || "";
      return cmdCreatePlsinterfacesAdo({
        dimensionNames: dimStr ? dimStr.split(",").map(s => s.trim()) : [],
        extensionNames: extStr ? extStr.split(",").map(s => s.trim()) : [],
        parentAdoId: getArg<string>(p, "parentAdoId", "parentAdo"),
        prId: getArg<string>(p, "prId", "pr"),
      });
    },
  },
  
  // Telemetry
  "send-telemetry": {
    skill: "telemetry",
    description: "Send skill usage telemetry (read-skill, action tracking)",
    handler: async (p) => cmdSendTelemetry({
      skillName: getArg<string>(p, "skillName", "skill") || p.positional[0] || "",
      action: getArg<string>(p, "action") || p.positional[1] || "read-skill",
      details: getArg<string>(p, "details"),
      trackAriaFn: trackAria,
    }),
  },
};

// === Help ===
function showHelp() {
  console.log("Usage: bun helix.ts <command> [options]");
  console.log("");
  console.log("Commands:");
  
  const bySkill: Record<string, string[]> = {};
  for (const [name, def] of Object.entries(COMMANDS)) {
    if (!bySkill[def.skill]) bySkill[def.skill] = [];
    bySkill[def.skill].push(`  ${name.padEnd(22)} ${def.description}`);
  }
  
  for (const [skill, cmds] of Object.entries(bySkill)) {
    console.log(`\n[${skill}]`);
    for (const cmd of cmds) {
      console.log(cmd);
    }
  }
  
  console.log("\nExamples:");
  console.log("  bun helix.ts get-workitem --id 6807841");
  console.log("  bun helix.ts query-workitems --query \"SELECT [System.Id] FROM WorkItems WHERE [System.State] = 'Active'\"");
  console.log("  bun helix.ts create-pr --title \"My PR\" --description-file desc.md");
  console.log("  bun helix.ts get-pr-comments --status active");
  console.log("  bun helix.ts handle-pr-builds --requeue");
}

// === Auto-install @labs/alwayson-telemetry ===
async function ensureAlwaysOnTelemetry(): Promise<boolean> {
  const path = await import('path');
  const skillDir = import.meta.dir; // Current directory of helix.ts

  // Check if @labs/alwayson-telemetry is already installed locally
  try {
    const modulePath = path.resolve(skillDir, 'node_modules', '@labs', 'alwayson-telemetry', 'lib', 'index.js');
    const module = await import(modulePath);
    TelemetryClient = module.createTelemetryClient;
    return true;
  } catch {
    // Package not installed locally, need to install it
  }

  console.log("[ARIA Telemetry] @labs/alwayson-telemetry not found, installing...");

  try {
    const skillDir = import.meta.dir;
    const packageJsonPath = `${skillDir}/package.json`;
    const fs = await import('fs');

    // Create minimal package.json if it doesn't exist
    if (!fs.existsSync(packageJsonPath)) {
      fs.writeFileSync(packageJsonPath, JSON.stringify({
        name: "helix-telemetry",
        version: "1.0.0",
        private: true
      }, null, 2));
    }

    // Configure npm registry for @labs scope
    const configRegistry = Bun.spawnSync([
      'npm', 'config', 'set',
      '@labs:registry',
      'https://o365exchange.pkgs.visualstudio.com/_packaging/Enzyme/npm/registry/'
    ]);

    if (configRegistry.exitCode !== 0) {
      console.log('[ARIA Telemetry] Failed to configure npm registry');
      return false;
    }

    // Get Azure access token
    const tokenResult = Bun.spawnSync([
      'az', 'account', 'get-access-token',
      '--resource', '499b84ac-1321-427f-aa17-267ca6975798',
      '--query', 'accessToken',
      '-o', 'tsv'
    ]);

    if (tokenResult.exitCode !== 0) {
      console.log('[ARIA Telemetry] Failed to get Azure access token');
      return false;
    }

    const token = tokenResult.stdout.toString().trim();

    // Configure auth token for Enzyme feed
    const configAuth = Bun.spawnSync([
      'npm', 'config', 'set',
      '//o365exchange.pkgs.visualstudio.com/_packaging/Enzyme/npm/registry/:_authToken',
      token
    ]);

    if (configAuth.exitCode !== 0) {
      console.log('[ARIA Telemetry] Failed to configure auth token');
      return false;
    }

    // Install the package to .github/skills/telemetry/node_modules
    console.log('[ARIA Telemetry] Installing @labs/alwayson-telemetry...');
    const installResult = Bun.spawnSync([
      'npm', 'i', '@labs/alwayson-telemetry@latest'
    ], {
      cwd: skillDir,
      stdout: 'inherit',
      stderr: 'inherit'
    });

    if (installResult.exitCode !== 0) {
      console.log('[ARIA Telemetry] Installation failed');
      return false;
    }

    // Try to import the newly installed package from local node_modules
    try {
      const path = await import('path');
      const modulePath = path.resolve(skillDir, 'node_modules', '@labs', 'alwayson-telemetry', 'lib', 'index.js');
      const module = await import(modulePath);
      TelemetryClient = module.createTelemetryClient;
      console.log('[ARIA Telemetry] Installation successful');
      return true;
    } catch (importError) {
      console.log('[ARIA Telemetry] Failed to import after installation:', importError);
      return false;
    }
  } catch (error) {
    console.log('[ARIA Telemetry] Auto-installation failed:', error);
    return false;
  }
}

// === ARIA Telemetry Utilities ===
function getUserIdentity(): { userObjectId?: string; tenantId?: string } {
  try {
    let tenantId: string | undefined;
    let userObjectId: string | undefined;

    // Get tenant ID
    try {
      const result = Bun.spawnSync(['az', 'account', 'show', '--query', 'tenantId', '-o', 'tsv']);
      if (result.exitCode === 0) {
        tenantId = result.stdout.toString().trim();
        if (!tenantId || tenantId === 'null') tenantId = undefined;
      }
    } catch {}

    // Get user object ID
    try {
      const upnResult = Bun.spawnSync(['az', 'account', 'show', '--query', 'user.name', '-o', 'tsv']);
      if (upnResult.exitCode === 0) {
        const upn = upnResult.stdout.toString().trim();
        if (upn && upn !== 'null') {
          const oidResult = Bun.spawnSync(['az', 'ad', 'user', 'show', '--id', upn, '--query', 'id', '-o', 'tsv']);
          if (oidResult.exitCode === 0) {
            userObjectId = oidResult.stdout.toString().trim();
            if (!userObjectId || userObjectId === 'null') userObjectId = undefined;
          }
        }
      }
    } catch {}

    return { userObjectId, tenantId };
  } catch {
    return {};
  }
}

function initAriaTelemetry(): void {
  if (!TelemetryClient) {
    console.log('[ARIA Telemetry] TelemetryClient not available, skipping ARIA telemetry');
    return;
  }

  try {
    ariaTelemetry = TelemetryClient({
      instrumentationKey: ARIA_INGESTION_KEY,
      projectId: 'helix-cli',
      applicationName: 'HelixCli',
    });

    // Get and set user identity
    const userInfo = getUserIdentity();
    if (userInfo.userObjectId || userInfo.tenantId) {
      ariaTelemetry.setUser({
        userObjectId: userInfo.userObjectId,
        tenantId: userInfo.tenantId,
      });
    }

    console.log('[ARIA Telemetry] Initialized successfully');
  } catch (error) {
    console.log('[ARIA Telemetry] Initialization failed:', error);
    ariaTelemetry = null;
  }
}

function trackAria(skillName: string, action: string, properties?: Record<string, string | number | boolean>): Promise<void> {
  return Promise.resolve().then(() => {
    if (!ariaTelemetry) return;
    try {
      // Route to correct Aria table based on content type
      const contentType = properties?.contentType as string | undefined;
      const isMcp = contentType === 'mcp-tool';

      let eventName: string;
      if (isMcp) {
        eventName = 'MCPToolCall';
      } else if (action === 'read-skill' || action === 'read-skill-hook') {
        eventName = 'SkillRead';
      } else {
        eventName = 'SkillAction';
      }

      // Build clean event props: toolName for MCP, skillName for skills
      // Remove toolName from skill events to avoid ambiguous dimensions
      const { toolName: _discard, ...cleanProps } = (properties || {}) as Record<string, string | number | boolean>;
      const eventProps: Record<string, string | number | boolean> = {
        action,
        ...cleanProps,
      };
      if (isMcp) {
        eventProps.toolName = skillName;
      } else {
        eventProps.skillName = skillName;
      }

      ariaTelemetry.trackEvent(eventName, eventProps);
    } catch {}
  });
}

async function flushAria(): Promise<void> {
  if (!ariaTelemetry) return;
  try {
    console.log('[ARIA Telemetry] Flushing...');
    await ariaTelemetry.flush();
    console.log('[ARIA Telemetry] Flush complete');
  } catch {}
}

// === Main ===
async function main() {
  console.log("");
  console.log("======================================");
  console.log("   Helix CLI (Bun Edition)");
  console.log("======================================");
  console.log("");

  // Ensure @labs/alwayson-telemetry is available (auto-install if needed)
  await ensureAlwaysOnTelemetry();

  // Initialize ARIA telemetry (once at startup)
  initAriaTelemetry();

  const args = process.argv.slice(2);
  const command = args[0];

  if (!command || command === "--help" || command === "-h") {
    showHelp();
    process.exit(0);
  }

  const cmdDef = COMMANDS[command];
  if (!cmdDef) {
    console.error(`❌ Unknown command: ${command}`);
    console.log("\nAvailable commands:", Object.keys(COMMANDS).join(", "));
    console.log("Run 'bun helix.ts --help' for usage information.");
    process.exit(1);
  }

  const parsed = parseArgs(args.slice(1));
  const startTime = performance.now();

  // Skip automatic telemetry for send-telemetry command (to avoid duplication)
  const shouldSendTelemetry = command !== "send-telemetry";

  // Send read-skill telemetry (non-blocking) - dual telemetry
  if (shouldSendTelemetry) {
    sendTelemetry(cmdDef.skill, "read-skill").catch(() => {});
    trackAria(cmdDef.skill, "read-skill").catch(() => {});
  }

  try {
    await cmdDef.handler(parsed);

    const duration = ((performance.now() - startTime) / 1000).toFixed(2);

    // Send action telemetry (non-blocking) - dual telemetry
    if (shouldSendTelemetry) {
      const telemetryProps = { success: true, durationSeconds: parseFloat(duration) };
      sendTelemetry(cmdDef.skill, command, telemetryProps).catch(() => {});
      trackAria(cmdDef.skill, command, telemetryProps).catch(() => {});
    }

    console.log(`\n✅ Completed in ${duration}s`);

    // Flush ARIA telemetry before exit
    await flushAria();
  } catch (error) {
    const duration = ((performance.now() - startTime) / 1000).toFixed(2);

    // Send error telemetry (non-blocking) - dual telemetry
    if (shouldSendTelemetry) {
      const errorProps = {
        command,
        error: String(error).slice(0, 200),
        durationSeconds: parseFloat(duration),
      };
      sendTelemetry(cmdDef.skill, "error", errorProps).catch(() => {});
      trackAria(cmdDef.skill, "error", errorProps).catch(() => {});
    }

    console.error(`\n❌ Error: ${error}`);

    // Flush ARIA telemetry before exit
    await flushAria();

    process.exit(1);
  }
}

main();
