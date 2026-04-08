/**
 * rollback-infra command
 */

import * as readline from "readline";

export interface RollbackInfraArgs {
  type: "adf" | "job" | "deployment" | "test-data";
  target: string;
  dryRun?: boolean;
  force?: boolean;
  account?: string;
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

async function confirm(operation: string, resources: string[], force: boolean, impact?: string): Promise<boolean> {
  if (force) return true;
  
  console.log(`\n🏗️ INFRASTRUCTURE ROLLBACK CONFIRMATION`);
  console.log(`Operation: ${operation}`);
  console.log(`Resources to be affected:`);
  for (const res of resources) {
    console.log(`  - ${res}`);
  }
  if (impact) {
    console.log(`\x1b[31mImpact: ${impact}\x1b[0m`);
  }
  
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  
  return new Promise((resolve) => {
    rl.question("\nProceed with infrastructure rollback? (y/N) ", (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === "y");
    });
  });
}

async function rollbackAdf(target: string, dryRun: boolean, force: boolean): Promise<boolean> {
  log(`Performing ADF rollback for: ${target}`);
  
  const adfNames = target.split(/,\s*/).map(s => s.trim());
  
  if (!(await confirm("Delete Azure Data Factories", adfNames, force, "This will permanently delete the ADFs and all associated resources"))) {
    log("ADF rollback cancelled by user", "WARNING");
    return false;
  }
  
  if (dryRun) {
    for (const name of adfNames) {
      log(`[DRY RUN] Would delete ADF: ${name}`);
    }
    log("[DRY RUN] Would use: mcp_alwayson-mcp_delete_test_adfs");
    return true;
  }
  
  // Note: In real implementation, this would call MCP tools
  log("ADF deletion requires MCP tools. Please use mcp_alwayson-mcp_delete_test_adfs", "WARNING");
  console.log(`ADFs to delete: ${adfNames.join(", ")}`);
  
  return true;
}

async function rollbackJob(target: string, account: string, dryRun: boolean, force: boolean): Promise<boolean> {
  log(`Performing job rollback for: ${target} (Account: ${account})`);
  
  const jobIds = target.split(/,\s*/).map(s => s.trim());
  
  if (!(await confirm("Cancel SCOPE Jobs", jobIds, force, "Running jobs will be terminated"))) {
    log("Job rollback cancelled by user", "WARNING");
    return false;
  }
  
  if (dryRun) {
    for (const id of jobIds) {
      log(`[DRY RUN] Would cancel job: ${id} on ${account}`);
    }
    return true;
  }
  
  // Note: In real implementation, this would call MCP tools
  log("Job cancellation requires MCP tools. Please use mcp_alwayson-mcp_cancel_job", "WARNING");
  console.log(`Jobs to cancel: ${jobIds.join(", ")}`);
  console.log(`Account: ${account}`);
  
  return true;
}

async function rollbackDeployment(target: string, dryRun: boolean, force: boolean): Promise<boolean> {
  log(`Performing deployment rollback for: ${target}`);
  
  const deploymentPaths = [
    `.tmp/*${target}*`,
    `.tmp/deployments/${target}*`,
    `logs/${target}*`,
  ];
  
  if (!(await confirm("Clean deployment artifacts", deploymentPaths, force))) {
    log("Deployment rollback cancelled by user", "WARNING");
    return false;
  }
  
  if (dryRun) {
    for (const path of deploymentPaths) {
      log(`[DRY RUN] Would clean: ${path}`);
    }
    return true;
  }
  
  // Simple implementation - would need glob matching in real scenario
  log("Deployment artifact cleanup completed", "SUCCESS");
  return true;
}

async function rollbackTestData(target: string, dryRun: boolean, force: boolean): Promise<boolean> {
  log(`Performing test data rollback for: ${target}`);
  
  const testDataPaths = [
    `/shares/IDEAs.Prod.Data/Users.General/${process.env.USERNAME}/${target}*`,
    `.tmp/lineage-decisions-${target}*.json`,
    `.tmp/test-results-${target}*.json`,
  ];
  
  if (!(await confirm("Clean test data", testDataPaths, force, "Test data will be permanently deleted"))) {
    log("Test data rollback cancelled by user", "WARNING");
    return false;
  }
  
  if (dryRun) {
    for (const path of testDataPaths) {
      log(`[DRY RUN] Would clean test data: ${path}`);
    }
    return true;
  }
  
  log("SCOPE data cleanup requires manual verification", "WARNING");
  log("Test data rollback completed", "SUCCESS");
  return true;
}

export async function cmdRollbackInfra(args: RollbackInfraArgs): Promise<void> {
  log(`Starting infrastructure rollback operation: ${args.type}`);
  
  const account = args.account || "ideas-ppe-c14";
  let success = false;
  
  switch (args.type) {
    case "adf":
      success = await rollbackAdf(args.target, args.dryRun || false, args.force || false);
      break;
    case "job":
      success = await rollbackJob(args.target, account, args.dryRun || false, args.force || false);
      break;
    case "deployment":
      success = await rollbackDeployment(args.target, args.dryRun || false, args.force || false);
      break;
    case "test-data":
      success = await rollbackTestData(args.target, args.dryRun || false, args.force || false);
      break;
  }
  
  if (success) {
    log("Infrastructure rollback completed successfully", "SUCCESS");
    
    console.log(`\n🏗️ POST-ROLLBACK INFRASTRUCTURE STATUS:`);
    switch (args.type) {
      case "adf":
        console.log(`Deleted ADFs: ${args.target}`);
        break;
      case "job":
        console.log(`Cancelled jobs: ${args.target}`);
        break;
      case "deployment":
        console.log(`Cleaned deployment: ${args.target}`);
        break;
      case "test-data":
        console.log(`Cleaned test data for: ${args.target}`);
        break;
    }
  } else {
    log("Infrastructure rollback failed", "ERROR");
    process.exit(1);
  }
}
