/**
 * rollback-code command
 */

import { $ } from "bun";
import { getGitStatus, isWorkingDirClean } from "../lib/git-utils";
import * as readline from "readline";

export interface RollbackCodeArgs {
  type: "full" | "build-cleanup" | "commit";
  target?: string;
  dryRun?: boolean;
  force?: boolean;
}

function log(message: string, level: "INFO" | "ERROR" | "WARNING" | "SUCCESS" = "INFO") {
  const timestamp = new Date().toISOString().slice(0, 19).replace("T", " ");
  const colors: Record<string, string> = {
    INFO: "\x1b[0m",
    ERROR: "\x1b[31m",
    WARNING: "\x1b[33m",
    SUCCESS: "\x1b[32m",
  };
  console.log(`${colors[level]}[${timestamp}] [${level}] ${message}\x1b[0m`);
}

async function confirm(operation: string, affectedItems: string[], force: boolean): Promise<boolean> {
  if (force) return true;
  
  console.log(`\n🔄 ROLLBACK CONFIRMATION`);
  console.log(`Operation: ${operation}`);
  console.log(`Affected items:`);
  for (const item of affectedItems) {
    console.log(`  - ${item}`);
  }
  
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  return new Promise((resolve) => {
    rl.question("\nProceed with rollback? (y/N) ", (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === "y");
    });
  });
}

async function rollbackFull(dryRun: boolean, force: boolean): Promise<boolean> {
  log("Performing full rollback...");
  
  const status = await getGitStatus();
  const changedFiles = status.map(s => s.substring(3));
  
  if (changedFiles.length === 0) {
    log("Working directory already clean", "SUCCESS");
    return true;
  }
  
  if (!(await confirm("Full rollback (reset all changes)", changedFiles, force))) {
    log("Rollback cancelled by user", "WARNING");
    return false;
  }
  
  if (dryRun) {
    log("[DRY RUN] Would execute: git checkout .");
    log("[DRY RUN] Would execute: git clean -fd");
    return true;
  }
  
  try {
    await $`git checkout .`.quiet();
    await $`git clean -fd`.quiet();
    log("Full rollback completed successfully", "SUCCESS");
    return true;
  } catch (error) {
    log(`Full rollback failed: ${error}`, "ERROR");
    return false;
  }
}

async function rollbackBuildCleanup(dryRun: boolean, force: boolean): Promise<boolean> {
  log("Performing build artifact cleanup...");
  
  const cleanupTargets = [
    "lib/",
    "*.tgz",
    "src/AlwaysOn/configs/*/*/_output/",
    "node_modules/.cache/",
    ".tmp/",
  ];
  
  if (!(await confirm("Build artifact cleanup", cleanupTargets, force))) {
    log("Cleanup cancelled by user", "WARNING");
    return false;
  }
  
  if (dryRun) {
    for (const target of cleanupTargets) {
      log(`[DRY RUN] Would clean: ${target}`);
    }
    log("[DRY RUN] Would run: yarn clean");
    return true;
  }
  
  try {
    // Run yarn clean if package.json exists
    const file = Bun.file("package.json");
    if (await file.exists()) {
      await $`yarn clean`.quiet();
    }
    
    // Clean specific patterns
    await $`git clean -fd "src/AlwaysOn/configs/*/*/_output/"`.quiet();
    
    log("Build cleanup completed", "SUCCESS");
    return true;
  } catch (error) {
    log(`Build cleanup failed: ${error}`, "ERROR");
    return false;
  }
}

async function rollbackCommit(target: string, dryRun: boolean, force: boolean): Promise<boolean> {
  if (!target) {
    log("Commit hash or phase name required for commit rollback", "ERROR");
    return false;
  }
  
  log(`Performing commit-based rollback to: ${target}`);
  
  let targetCommit = target;
  
  // Check if target is a phase name pattern
  const phaseMatch = target.match(/^Phase-(\d+)$/i);
  if (phaseMatch) {
    const phaseNum = phaseMatch[1];
    const commitMsgPattern = `Phase ${phaseNum} Complete:`;
    
    const commits = (await $`git log --oneline --grep=${commitMsgPattern} -n 10`.text()).trim();
    if (!commits) {
      log(`No commit found for ${target}`, "ERROR");
      return false;
    }
    
    targetCommit = commits.split("\n")[0].split(" ")[0];
    log(`Found Phase ${phaseNum} commit: ${targetCommit}`);
  }
  
  // Validate commit exists
  try {
    await $`git cat-file -e ${targetCommit}^{commit}`.quiet();
  } catch {
    log(`Invalid commit hash: ${targetCommit}`, "ERROR");
    return false;
  }
  
  const currentCommit = (await $`git rev-parse HEAD`.text()).trim();
  if (currentCommit === targetCommit) {
    log(`Already at target commit ${targetCommit}`);
    return true;
  }
  
  const commitInfo = (await $`git show --oneline -s ${targetCommit}`.text()).trim();
  const filesToReset = (await $`git diff --name-only ${targetCommit}..HEAD`.text()).trim().split("\n");
  
  if (!(await confirm(`Reset to commit: ${commitInfo}`, filesToReset, force))) {
    log("Rollback cancelled by user", "WARNING");
    return false;
  }
  
  if (dryRun) {
    log(`[DRY RUN] Would execute: git reset --hard ${targetCommit}`);
    for (const file of filesToReset) {
      log(`[DRY RUN]   ${file}`);
    }
    return true;
  }
  
  try {
    await $`git reset --hard ${targetCommit}`.quiet();
    log(`Successfully reset to commit: ${targetCommit}`, "SUCCESS");
    return true;
  } catch (error) {
    log(`Commit rollback failed: ${error}`, "ERROR");
    return false;
  }
}

export async function cmdRollbackCode(args: RollbackCodeArgs): Promise<void> {
  log(`Starting code rollback operation: ${args.type}`);
  
  let success = false;
  
  switch (args.type) {
    case "full":
      success = await rollbackFull(args.dryRun || false, args.force || false);
      break;
    case "build-cleanup":
      success = await rollbackBuildCleanup(args.dryRun || false, args.force || false);
      break;
    case "commit":
      success = await rollbackCommit(args.target || "", args.dryRun || false, args.force || false);
      break;
  }
  
  if (success) {
    log("Code rollback completed successfully", "SUCCESS");
    
    console.log(`\n📊 POST-ROLLBACK STATUS:`);
    const finalStatus = await getGitStatus();
    if (finalStatus.length > 0) {
      console.log("Modified files remaining:");
      for (const file of finalStatus) {
        console.log(`  ${file}`);
      }
    } else {
      console.log("Working directory clean");
    }
  } else {
    log("Code rollback failed", "ERROR");
    process.exit(1);
  }
}
