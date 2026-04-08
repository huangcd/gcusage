/**
 * get-pr-comments command
 */

import { getPrThreads, getPullRequestByBranch, type PrThread } from "../lib/ado-client";
import { getCurrentBranch } from "../lib/git-utils";

export interface GetPrCommentsArgs {
  prId?: number;
  sourceBranch?: string;
  status?: "active" | "closed" | "all";
  excludeSystem?: boolean; // Changed from includeSystem to excludeSystem
}

export async function cmdGetPrComments(args: GetPrCommentsArgs): Promise<PrThread[]> {
  // Resolve PR ID
  let prId = args.prId;
  if (!prId) {
    const branch = args.sourceBranch || await getCurrentBranch();
    console.log(`Looking up PR for branch: ${branch}...`);
    
    const pr = await getPullRequestByBranch(branch);
    if (!pr) {
      throw new Error(`No PR found for branch: ${branch}`);
    }
    
    prId = pr.pullRequestId;
    console.log(`Found PR #${prId}`);
  }
  
  console.log(`\n========================================`);
  console.log(`Getting PR #${prId} Comments`);
  console.log(`========================================`);
  console.log(`Filter: ${args.status || "active"}`);
  console.log(``);
  
  let threads = await getPrThreads(prId);
  
  // Filter by status
  const statusFilter = args.status || "active";
  if (statusFilter !== "all") {
    threads = threads.filter(t => t.status === statusFilter);
  }
  
  // Filter out pure system notification threads (branch updates, etc.)
  // By default, keep threads with MerlinBot and user comments
  if (args.excludeSystem) {
    // If excludeSystem is true, remove threads that are ONLY system notifications
    // (but keep MerlinBot threads which are technically "system" but contain meaningful feedback)
    threads = threads.filter(t => {
      // Keep if any comment is from a user (not system) OR from MerlinBot
      return t.comments.some(c =>
        c.commentType !== "system" ||
        c.author.displayName.toLowerCase().includes("merlin")
      );
    });
  } else {
    // Default behavior: keep threads that have meaningful content
    // - Non-system comments (user comments)
    // - MerlinBot comments (even though they may be typed as "system")
    // - Exclude threads that are ONLY empty system notifications (like "updated the pull request")
    threads = threads.filter(t => {
      return t.comments.some(c =>
        c.commentType !== "system" ||
        c.author.displayName.toLowerCase().includes("merlin") ||
        (c.content && c.content.length > 100) // Keep if content is substantial
      );
    });
  }
  
  if (threads.length === 0) {
    console.log(`No comments found matching the filter.`);
    return [];
  }
  
  console.log(`Found ${threads.length} thread(s):\n`);
  
  for (const thread of threads) {
    console.log(`-----------------------------------------`);
    let headerLine = `Thread #${thread.id}`;
    if (thread.status) headerLine += ` [${thread.status}]`;
    console.log(headerLine);
    
    // File context
    if (thread.threadContext?.filePath) {
      console.log(`File: ${thread.threadContext.filePath}`);
      if (thread.threadContext.rightFileStart) {
        console.log(`Line: ${thread.threadContext.rightFileStart.line}`);
      }
    }
    
    // Comments
    for (const comment of thread.comments) {
      // Skip system comments only if excludeSystem is true
      if (comment.commentType === "system" && args.excludeSystem) continue;

      // Skip if no content
      if (!comment.content) continue;

      // Clean content
      let content = comment.content.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
      
      // Skip AI boilerplate
      content = content.replace(/AI-generated content may be incorrect\..*$/, "");
      content = content.replace(/Rate this:.*$/, "");
      content = content.trim();
      
      // Truncate
      if (content.length > 400) {
        content = content.substring(0, 400) + "...";
      }
      
      const authorIcon = comment.author.displayName.includes("Merlin") ? "🤖" : "👤";
      console.log(`  ${authorIcon} [${comment.author.displayName}]:`);
      console.log(`  ${content}\n`);
    }
  }
  
  console.log(`-----------------------------------------`);
  console.log(`Tip: Use --status all to see resolved threads`);
  console.log(`Tip: Use --exclude-system to hide system notification threads`);

  return threads;
}
