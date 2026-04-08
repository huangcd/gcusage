/**
 * handle-pr-builds command
 */

import { getPullRequestByBranch, type AdoConfig } from "../lib/ado-client";
import { getCurrentBranch, getRepoNameFromRemote, getProjectFromRemote } from "../lib/git-utils";
import { $ } from "bun";

export interface HandlePrBuildsArgs {
  prId?: number;
  sourceBranch?: string;
  requeue?: boolean;
  showAll?: boolean;
  outputJson?: boolean;
  repository?: string;
  project?: string;
}

interface BuildDiagnosis {
  type: string;
  category: string;
  description: string;
  autoFixable: boolean;
  fixSuggestion: string;
  affectedFile?: string;
  errorDetails: string[];
}

function analyzeFailureReason(policy: any): BuildDiagnosis {
  const diagnosis: BuildDiagnosis = {
    type: "Unknown",
    category: "unknown",
    description: "Unknown failure - check build logs for details",
    autoFixable: false,
    fixSuggestion: "Review the build logs manually",
    errorDetails: [],
  };
  
  const errors = policy.context?.buildOutputPreview?.errors || [];
  if (errors.length === 0) {
    return diagnosis;
  }
  
  for (const err of errors) {
    const msg = err.message || "";
    diagnosis.errorDetails.push(msg);
    
    // Invalid Test Deployment IDs
    if (msg.match(/Invalid GUIDs|N\/A.*is not valid|PRDescriptionChecker.*failed/i)) {
      diagnosis.type = "InvalidTestDeploymentId";
      diagnosis.category = "pr-description";
      diagnosis.description = "PR description contains invalid Test Deployment IDs";
      diagnosis.autoFixable = true;
      diagnosis.fixSuggestion = "Fix the PR description by either:\n1. Remove Option 1 section if no test IDs\n2. Add valid deployment IDs from a successful test";
      return diagnosis;
    }
    
    // Compilation errors (C#)
    if (msg.match(/error CS\d+/)) {
      diagnosis.type = "CompilationError";
      diagnosis.category = "code";
      diagnosis.description = "C# compilation failed";
      diagnosis.fixSuggestion = "Fix the C# compilation errors in the code";
      return diagnosis;
    }
    
    // TypeScript errors
    if (msg.match(/error TS\d+|SyntaxError/)) {
      diagnosis.type = "TypeScriptError";
      diagnosis.category = "code";
      diagnosis.description = "TypeScript compilation failed";
      diagnosis.fixSuggestion = "Fix the TypeScript errors in the code";
      return diagnosis;
    }
    
    // Test failures
    if (msg.match(/test.*failed|Test run.*failed/i)) {
      diagnosis.type = "TestFailure";
      diagnosis.category = "test";
      diagnosis.description = "Unit tests failed";
      diagnosis.fixSuggestion = "Fix the failing unit tests";
      return diagnosis;
    }
    
    // Timeout
    if (msg.match(/timeout|timed out/i)) {
      diagnosis.type = "Timeout";
      diagnosis.category = "infrastructure";
      diagnosis.description = "Build or test timed out";
      diagnosis.fixSuggestion = "Re-queue the build - may be transient";
      return diagnosis;
    }
  }
  
  return diagnosis;
}

export async function cmdHandlePrBuilds(args: HandlePrBuildsArgs): Promise<any> {
  const org = "https://o365exchange.visualstudio.com";
  const project = args.project || (await getProjectFromRemote()) || "O365 Core";
  const repository = args.repository || (await getRepoNameFromRemote()) || "NitroUMDP";
  const repoConfig: Partial<AdoConfig> = { org, project, repository };
  
  // Resolve PR ID
  let prId = args.prId;
  if (!prId) {
    const branch = args.sourceBranch || await getCurrentBranch();
    if (!args.outputJson) {
      console.log(`Looking up PR for branch: ${branch}...`);
    }
    
    const pr = await getPullRequestByBranch(branch, repoConfig);
    if (!pr) {
      throw new Error(`No active PR found for branch: ${branch}`);
    }
    
    prId = pr.pullRequestId;
    if (!args.outputJson) {
      console.log(`Found PR #${prId}`);
    }
  }
  
  // Get policy evaluations via az cli
  const policyResult = await $`az repos pr policy list --org ${org} --id ${prId} -o json`.json();
  
  // Filter to build policies
  let policies = policyResult;
  if (!args.showAll) {
    policies = policies.filter((p: any) => p.configuration?.type?.displayName === "Build");
  }
  
  // Group by status
  const approved = policies.filter((p: any) => p.status === "approved");
  const rejected = policies.filter((p: any) => p.status === "rejected");
  const running = policies.filter((p: any) => p.status === "running");
  const queued = policies.filter((p: any) => p.status === "queued");
  
  // Diagnose failures
  const diagnoses = rejected.map((policy: any) => {
    const buildName = policy.context?.buildDefinitionName || policy.configuration?.settings?.displayName;
    return {
      buildName,
      buildId: policy.context?.buildId,
      buildUrl: `${org}/${project}/_build/results?buildId=${policy.context?.buildId}`,
      evaluationId: policy.evaluationId,
      diagnosis: analyzeFailureReason(policy),
    };
  });
  
  // Output JSON if requested
  if (args.outputJson) {
    return {
      prId,
      prUrl: `${org}/${project}/_git/${repository}/pullrequest/${prId}`,
      summary: {
        approved: approved.length,
        rejected: rejected.length,
        running: running.length,
        queued: queued.length,
        allPassed: rejected.length === 0 && running.length === 0 && queued.length === 0,
      },
      failedBuilds: diagnoses,
    };
  }
  
  // Display results
  console.log(`\n========================================`);
  console.log(`PR #${prId} Build Status`);
  console.log(`========================================`);
  console.log(`URL: ${org}/${project}/_git/${repository}/pullrequest/${prId}\n`);
  
  console.log(`Status Summary:`);
  console.log(`  ✅ Approved: ${approved.length}`);
  console.log(`  ❌ Rejected: ${rejected.length}`);
  console.log(`  🔄 Running:  ${running.length}`);
  console.log(`  ⏳ Queued:   ${queued.length}\n`);
  
  // Show failed builds
  if (rejected.length > 0) {
    console.log(`-----------------------------------------`);
    console.log(`FAILED BUILDS & DIAGNOSIS:\n`);
    
    for (const d of diagnoses) {
      console.log(`  ❌ ${d.buildName}`);
      console.log(`     Build #${d.buildId}: ${d.buildUrl}`);
      console.log(`     Type: ${d.diagnosis.type}`);
      console.log(`     Category: ${d.diagnosis.category}`);
      console.log(`     Fix: ${d.diagnosis.fixSuggestion}\n`);
    }
  }
  
  // Requeue if requested
  if (args.requeue && rejected.length > 0) {
    console.log(`-----------------------------------------`);
    console.log(`RE-QUEUING FAILED BUILDS...\n`);
    
    for (const d of diagnoses) {
      console.log(`  Re-queuing: ${d.buildName}...`);
      try {
        await $`az repos pr policy queue --org ${org} --id ${prId} --evaluation-id ${d.evaluationId} -o json`;
        console.log(`    ✅ Queued`);
      } catch (error) {
        console.log(`    ❌ Failed`);
      }
    }
  }
  
  // Tips
  if (rejected.length > 0 && !args.requeue) {
    console.log(`\nNext Steps:`);
    console.log(`  1. Fix the issues based on the diagnosis above`);
    console.log(`  2. Commit and push your changes`);
    console.log(`  3. Run: bun helix.ts handle-pr-builds --requeue`);
  }
  
  return {
    prId,
    approved: approved.length,
    rejected: rejected.length,
    running: running.length,
    queued: queued.length,
    allPassed: rejected.length === 0 && running.length === 0 && queued.length === 0,
    diagnoses,
  };
}
