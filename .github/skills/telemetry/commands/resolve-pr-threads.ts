/**
 * resolve-pr-threads command
 */

import { getPrThreads, getPullRequestByBranch, type AdoConfig } from "../lib/ado-client";
import { getAdoHeaders } from "../lib/azure-auth";
import { getCurrentBranch, getRepoNameFromRemote, getProjectFromRemote } from "../lib/git-utils";
import { $ } from "bun";

export interface ResolvePrThreadsArgs {
  prId?: number;
  threadId?: number;
  replyMessage?: string;
  status?: "fixed" | "closed" | "wontFix" | "active";
  resolveAll?: boolean;
  filter?: string;
  repository?: string;
  project?: string;
}

async function resolveThread(
  prId: number,
  threadId: number,
  replyMessage: string,
  status: string,
  repoConfig?: Partial<AdoConfig>
): Promise<boolean> {
  const headers = await getAdoHeaders();
  const project = repoConfig?.project || (await getProjectFromRemote()) || "O365 Core";
  const org = repoConfig?.org || "https://o365exchange.visualstudio.com";
  const repository = repoConfig?.repository || (await getRepoNameFromRemote()) || "NitroUMDP";
  
  // Get repo info
  const repoResponse = await fetch(`${org}/${project}/_apis/git/repositories/${repository}?api-version=7.0`, { headers });
  const repo = await repoResponse.json();
  
  // Add reply comment
  const commentBody = JSON.stringify({
    content: replyMessage,
    parentCommentId: 1,
  });
  
  const commentUrl = `${org}/${project}/_apis/git/repositories/${repo.id}/pullRequests/${prId}/threads/${threadId}/comments?api-version=7.0`;
  
  try {
    await fetch(commentUrl, {
      method: "POST",
      headers,
      body: commentBody,
    });
    console.log(`  Reply added`);
  } catch (error) {
    console.warn(`  Warning: Failed to add reply`);
  }
  
  // Update status
  const statusBody = JSON.stringify({ status });
  const statusUrl = `${org}/${project}/_apis/git/repositories/${repo.id}/pullRequests/${prId}/threads/${threadId}?api-version=7.0`;
  
  try {
    await fetch(statusUrl, {
      method: "PATCH",
      headers,
      body: statusBody,
    });
    console.log(`  Status -> ${status}`);
    return true;
  } catch (error) {
    console.error(`  Error: Failed to update status`);
    return false;
  }
}

export async function cmdResolvePrThreads(args: ResolvePrThreadsArgs): Promise<void> {
  const filter = args.filter || "*Merlin*";
  const status = args.status || "fixed";
  const repoConfig: Partial<AdoConfig> = {};
  if (args.repository) repoConfig.repository = args.repository;
  if (args.project) repoConfig.project = args.project;
  
  // Resolve PR ID
  let prId = args.prId;
  if (!prId) {
    const branch = await getCurrentBranch();
    console.log(`Looking up PR for branch: ${branch}...`);
    
    const pr = await getPullRequestByBranch(branch, repoConfig);
    if (!pr) {
      throw new Error(`No active PR found for branch: ${branch}`);
    }
    
    prId = pr.pullRequestId;
    console.log(`Found PR #${prId}`);
  }
  
  console.log(`\nFetching threads for PR #${prId}...`);
  
  const allThreads = await getPrThreads(prId, repoConfig);
  
  // Filter by author name pattern
  const filteredThreads = allThreads.filter(t => {
    const authorName = t.comments[0]?.author.displayName || "";
    const pattern = filter.replace(/\*/g, ".*");
    return new RegExp(pattern, "i").test(authorName);
  });
  
  // If no specific action, list threads
  if (!args.threadId && !args.resolveAll) {
    console.log(`\n========================================`);
    console.log(`Threads matching filter: ${filter}`);
    console.log(`========================================\n`);
    
    for (const thread of filteredThreads) {
      const statusIcon = thread.status === "active" ? "🟡" : thread.status === "fixed" ? "🟢" : "⚫";
      console.log(`${statusIcon} Thread ${thread.id}: ${thread.status}`);
    }
    
    const activeCount = filteredThreads.filter(t => t.status === "active").length;
    const fixedCount = filteredThreads.filter(t => t.status === "fixed").length;
    console.log(`\nSummary: ${filteredThreads.length} total | ${activeCount} active | ${fixedCount} fixed`);
    
    if (activeCount > 0) {
      console.log(`\nTo resolve all active threads, run:`);
      console.log(`  bun helix.ts resolve-pr-threads --pr-id ${prId} --resolve-all --reply-message "Your fix message"`);
    }
    return;
  }
  
  // Validate reply message
  if (!args.replyMessage) {
    throw new Error("Reply message is required when resolving threads. Use --reply-message");
  }
  
  // Determine threads to resolve
  let threadsToResolve: number[] = [];
  if (args.threadId) {
    threadsToResolve = [args.threadId];
  } else if (args.resolveAll) {
    threadsToResolve = filteredThreads
      .filter(t => t.status === "active")
      .map(t => t.id);
    
    if (threadsToResolve.length === 0) {
      console.log(`No active threads found matching filter: ${filter}`);
      return;
    }
    
    console.log(`Found ${threadsToResolve.length} active thread(s) to resolve`);
  }
  
  // Process threads
  let successCount = 0;
  let failCount = 0;
  
  for (const tid of threadsToResolve) {
    console.log(`\nProcessing thread ${tid}...`);
    
    const success = await resolveThread(prId, tid, args.replyMessage, status, repoConfig);
    if (success) {
      successCount++;
    } else {
      failCount++;
    }
  }
  
  console.log(`\n========================================`);
  console.log(`Results: ${successCount} succeeded, ${failCount} failed`);
  console.log(`========================================`);
}
