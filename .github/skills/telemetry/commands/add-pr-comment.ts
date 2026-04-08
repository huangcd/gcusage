/**
 * add-pr-comment command
 */

import { addPrComment, getPullRequestByBranch, type PrThread } from "../lib/ado-client";
import { getCurrentBranch } from "../lib/git-utils";
import { existsSync, readFileSync } from "fs";

export interface AddPrCommentArgs {
  prId?: number;
  sourceBranch?: string;
  content?: string;
  contentFile?: string;
  filePath?: string;
  lineNumber?: number;
  lineStart?: number;
  lineEnd?: number;
  status?: "active" | "closed" | "fixed" | "wontFix";
}

export async function cmdAddPrComment(args: AddPrCommentArgs): Promise<PrThread> {
  // Validate content
  let content = args.content;
  if (args.contentFile) {
    if (!existsSync(args.contentFile)) {
      throw new Error(`Content file not found: ${args.contentFile}`);
    }
    content = readFileSync(args.contentFile, "utf-8");
  }
  
  if (!content) {
    throw new Error("Either --content or --content-file must be provided");
  }
  
  // Resolve PR ID
  let prId = args.prId;
  if (!prId) {
    const branch = args.sourceBranch || await getCurrentBranch();
    console.log(`Looking up PR for branch: ${branch}...`);
    
    const pr = await getPullRequestByBranch(branch);
    if (!pr) {
      throw new Error(`No active PR found for branch: ${branch}`);
    }
    
    prId = pr.pullRequestId;
    console.log(`Found PR #${prId}`);
  }
  
  console.log(`\n📝 Creating comment on PR #${prId}...`);
  
  if (args.filePath) {
    console.log(`File: ${args.filePath}`);
    if (args.lineNumber) {
      console.log(`Line: ${args.lineNumber}`);
    } else if (args.lineStart && args.lineEnd) {
      console.log(`Lines: ${args.lineStart}-${args.lineEnd}`);
    }
  }
  
  const thread = await addPrComment({
    prId,
    content,
    filePath: args.filePath,
    lineNumber: args.lineNumber,
    lineStart: args.lineStart,
    lineEnd: args.lineEnd,
    status: args.status,
  });
  
  console.log(`\n✅ Comment thread created successfully!`);
  console.log(`Thread ID: ${thread.id}`);
  console.log(`Status: ${thread.status}`);
  
  return thread;
}
