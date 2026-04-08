/**
 * get-pr-diff command (equivalent to getPRDiff.ps1)
 */

import { getChangedFiles } from "../lib/git-utils";

export interface GetPrDiffArgs {
  remote?: string;
  baseBranch?: string;
}

export async function cmdGetPrDiff(args: GetPrDiffArgs): Promise<Array<{ status: string; file: string }>> {
  const remote = args.remote || "origin";
  const baseBranch = args.baseBranch || "master";
  
  console.log(`\n🔍 Getting changed files compared to ${remote}/${baseBranch}...`);
  
  const changes = await getChangedFiles(remote, baseBranch);
  
  if (changes.length === 0) {
    console.log("No changes detected.");
    return [];
  }
  
  console.log(`\nFound ${changes.length} changed file(s):\n`);
  
  for (const { status, file } of changes) {
    const statusIcon = status === "A" ? "➕" : status === "M" ? "✏️" : status === "D" ? "❌" : "🔄";
    console.log(`${statusIcon} ${status}\t${file}`);
  }
  
  return changes;
}
