/**
 * Git utility functions
 */

import { $ } from "bun";

/**
 * Get current git branch name
 */
export async function getCurrentBranch(): Promise<string> {
  const result = await $`git rev-parse --abbrev-ref HEAD`.text();
  return result.trim();
}

/**
 * Get git repository root directory
 */
export async function getRepoRoot(): Promise<string> {
  const result = await $`git rev-parse --show-toplevel`.text();
  return result.trim();
}

/**
 * Get git status (porcelain format)
 */
export async function getGitStatus(): Promise<string[]> {
  const result = await $`git status --porcelain`.text();
  return result.trim().split("\n").filter(Boolean);
}

/**
 * Check if working directory is clean
 */
export async function isWorkingDirClean(): Promise<boolean> {
  const status = await getGitStatus();
  return status.length === 0;
}

/**
 * Safely decode a URI component, falling back to the raw value on malformed input.
 */
function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Infer ADO repository name from git remote origin URL.
 * Supports:
 *   https://o365exchange.visualstudio.com/DefaultCollection/O365%20Core/_git/PLSMSISecurity
 *   https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP
 *   https://dev.azure.com/{org}/{project}/_git/{repo}
 *   git@ssh.dev.azure.com:v3/{org}/{project}/{repo}
 * Returns the repo name (e.g., "PLSMSISecurity") or null if it can't be parsed.
 */
export async function getRepoNameFromRemote(): Promise<string | null> {
  try {
    const url = (await $`git remote get-url origin`.text()).trim();
    const match = url.match(/\/_git\/([^\/\s]+)/) || url.match(/:v3\/[^\/]+\/[^\/]+\/([^\/\s]+)/);
    if (!match) return null;
    let repo = safeDecode(match[1]);
    // Strip trailing .git suffix if present
    if (repo.endsWith(".git")) repo = repo.slice(0, -4);
    return repo;
  } catch {
    return null;
  }
}

/**
 * Infer ADO project name from git remote origin URL.
 * Supports visualstudio.com and dev.azure.com URL formats.
 * Returns the project name (e.g., "O365 Core") or null.
 */
export async function getProjectFromRemote(): Promise<string | null> {
  try {
    const url = (await $`git remote get-url origin`.text()).trim();
    // visualstudio.com format (with optional /DefaultCollection/)
    const vsMatch = url.match(/visualstudio\.com(?:\/DefaultCollection)?\/([^\/]+)\/_git\//);
    if (vsMatch) return safeDecode(vsMatch[1]);
    // dev.azure.com format: https://dev.azure.com/{org}/{project}/_git/{repo}
    const devMatch = url.match(/dev\.azure\.com\/[^\/]+\/([^\/]+)\/_git\//);
    if (devMatch) return safeDecode(devMatch[1]);
    // SSH format: git@ssh.dev.azure.com:v3/{org}/{project}/{repo}
    const sshMatch = url.match(/:v3\/[^\/]+\/([^\/]+)\//);
    if (sshMatch) return safeDecode(sshMatch[1]);
    return null;
  } catch {
    return null;
  }
}

/**
 * Get current username from git config
 */
export async function getGitUsername(): Promise<string> {
  try {
    const email = await $`git config user.email`.text();
    const match = email.match(/^([^@]+)@/);
    if (match) return match[1];
  } catch {
    // Fall through to environment
  }
  
  return process.env.USERNAME?.toLowerCase() || process.env.USER?.toLowerCase() || "unknown";
}

/**
 * Get changed files between current branch and remote base
 */
export async function getChangedFiles(
  remote = "origin",
  baseBranch = "master"
): Promise<Array<{ status: string; file: string }>> {
  // Fetch latest
  await $`git fetch ${remote} ${baseBranch}`.quiet();
  
  // Get merge base
  const mergeBase = (await $`git merge-base ${remote}/${baseBranch} HEAD`.text()).trim();
  
  // Get changed files
  const diffOutput = await $`git diff --name-status ${mergeBase} HEAD`.text();
  
  const changes: Array<{ status: string; file: string }> = [];
  for (const line of diffOutput.trim().split("\n")) {
    const match = line.match(/^([AMDRC])\t(.+)$/);
    if (match) {
      changes.push({ status: match[1], file: match[2] });
    }
  }
  
  return changes;
}
