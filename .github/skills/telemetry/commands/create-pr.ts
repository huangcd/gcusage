/**
 * create-pr command
 */

import { createPullRequest, updatePrDescription, getPullRequestByBranch, type PullRequest, type AdoConfig } from "../lib/ado-client";
import { getCurrentBranch, getGitUsername } from "../lib/git-utils";
import { existsSync, readFileSync } from "fs";
import { $ } from "bun";

const CO_AUTHOR_SIGNATURE = `

---

Co-Authored-By: Claude ([Helix Skills](https://aka.ms/nitrohelix))`;

export interface CreatePrArgs {
  title?: string;
  description?: string;
  descriptionFile?: string;
  sourceBranch?: string;
  targetBranch?: string;
  draft?: boolean;
  workItemIds?: string;
  labels?: string;
  updatePrId?: number;
  createBranch?: boolean;
  featureName?: string;
  repository?: string;
  project?: string;
}

export async function cmdCreatePr(args: CreatePrArgs): Promise<PullRequest> {
  const repoConfig: Partial<AdoConfig> = {};
  if (args.repository) repoConfig.repository = args.repository;
  if (args.project) repoConfig.project = args.project;
  // Load description from file if specified
  let description = args.description || "";
  if (args.descriptionFile) {
    if (existsSync(args.descriptionFile)) {
      description = readFileSync(args.descriptionFile, "utf-8");
      console.log(`Loaded description from: ${args.descriptionFile} (${description.length} chars)`);
    } else {
      throw new Error(`Description file not found: ${args.descriptionFile}`);
    }
  }
  
  // Validate description length
  if (description && description.length > 4000) {
    console.error(`\n========================================`);
    console.error(`  ERROR: PR Description Too Long`);
    console.error(`========================================`);
    console.error(`  Current length: ${description.length} characters`);
    console.error(`  Maximum length: 4000 characters`);
    console.error(`  Exceeded by:    ${description.length - 4000} characters`);
    throw new Error(`Description exceeds 4000 character limit`);
  }
  
  if (description) {
    console.log(`✅ Description length: ${description.length}/4000 chars`);
  }
  
  // Add co-author signature
  if (description && !description.includes("Co-Authored-By")) {
    description = description.trimEnd() + CO_AUTHOR_SIGNATURE;
  }
  
  // Update existing PR if specified
  if (args.updatePrId) {
    console.log(`\n========================================`);
    console.log(`Updating Existing Pull Request #${args.updatePrId}`);
    console.log(`========================================`);
    
    const result = await updatePrDescription(args.updatePrId, description, args.title, repoConfig);
    
    console.log(`\n✅ PR #${args.updatePrId} description updated successfully`);
    console.log(`URL: ${result._links?.html?.href || `PR #${args.updatePrId}`}`);
    
    return result;
  }
  
  // Validate title for new PR
  if (!args.title) {
    throw new Error("Title is required when creating a new PR. Use --title parameter.");
  }
  
  // Get source branch
  let sourceBranch = args.sourceBranch;
  if (!sourceBranch) {
    sourceBranch = await getCurrentBranch();
    console.log(`Using current branch: ${sourceBranch}`);
  }
  
  // Create new branch if requested
  if (args.createBranch) {
    if (!args.featureName) {
      throw new Error("Feature name required when using --create-branch");
    }
    
    const username = await getGitUsername();
    sourceBranch = `u/${username}/${args.featureName}`;
    
    console.log(`Creating new branch: ${sourceBranch}`);
    
    await $`git checkout -b ${sourceBranch}`;
    await $`git push -u origin ${sourceBranch}`;
    
    console.log(`✅ Branch created and pushed: ${sourceBranch}`);
  }
  
  console.log(`\n========================================`);
  console.log(`Creating Azure DevOps Pull Request`);
  console.log(`========================================`);
  console.log(`Source: ${sourceBranch} -> Target: ${args.targetBranch || "master"}`);
  console.log(`Title:  ${args.title}`);
  console.log(``);
  
  // Check if PR already exists
  const existingPr = await getPullRequestByBranch(sourceBranch, repoConfig);
  if (existingPr) {
    console.log(`⚠️  PR #${existingPr.pullRequestId} already exists for branch ${sourceBranch}`);
    console.log(`Updating existing PR instead of creating duplicate...`);
    
    const result = await updatePrDescription(existingPr.pullRequestId, description, args.title, repoConfig);
    console.log(`✅ PR #${existingPr.pullRequestId} updated`);
    return result;
  }
  
  // Create PR
  const pr = await createPullRequest({
    title: args.title,
    description: description || "Please update this PR description.",
    sourceBranch,
    targetBranch: args.targetBranch,
    isDraft: args.draft,
  }, repoConfig);
  
  console.log(`\n========================================`);
  console.log(`  ✅ Pull Request Created!`);
  console.log(`========================================`);
  console.log(`PR ID: ${pr.pullRequestId}`);
  console.log(`URL:   ${pr.repository.webUrl}/pullrequest/${pr.pullRequestId}`);
  
  return pr;
}
