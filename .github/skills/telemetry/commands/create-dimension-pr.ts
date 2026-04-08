/**
 * create-dimension-pr: Creates a PR for a new dimension with proper description and ADO links.
 *
 * Generates PR description following the template and creates a PR with linked work items.
 */

import { cmdCreatePr } from "./create-pr";
import { writeFileSync, unlinkSync, mkdirSync, existsSync } from "fs";
import { join, dirname } from "path";

export interface CreateDimensionPrOptions {
  dimensionName: string;
  plsAdoId: string;
  deploymentId: string;
  wizardUrlRow: string;
  wizardUrlEudb: string;
  jobId: string;
  rowCount: number;
  requestAdoId?: string;
}

function findRepoRoot(): string {
  let dir = process.cwd();
  while (dir !== dirname(dir)) {
    if (existsSync(join(dir, ".git"))) {
      return dir;
    }
    dir = dirname(dir);
  }
  return process.cwd();
}

export async function cmdCreateDimensionPr(options: CreateDimensionPrOptions): Promise<void> {
  const {
    dimensionName,
    plsAdoId,
    deploymentId,
    wizardUrlRow,
    wizardUrlEudb,
    jobId,
    rowCount,
    requestAdoId,
  } = options;

  if (!dimensionName || !plsAdoId || !deploymentId || !wizardUrlRow || !wizardUrlEudb || !jobId || rowCount === undefined) {
    throw new Error(
      "Missing required parameters. Required: --dimension-name, --pls-ado-id, --deployment-id, --wizard-url-row, --wizard-url-eudb, --job-id, --row-count"
    );
  }

  console.log(`Creating PR for dimension: \x1b[36m${dimensionName}\x1b[0m`);

  // Generate PR description following template
  const requestAdoLine = requestAdoId ? `\n**Request ADO**: #${requestAdoId}\n` : "";

  const prDesc = `## Why?

Create new standard dimension IDEAS${dimensionName} to support dimension mapping.
${requestAdoLine}
## What?

Adds IDEAS${dimensionName} standard dimension:
- CSV mapping table (\`IDEAS${dimensionName}.csv\`)
- TypeScript ScopeConnector (\`IDEAS${dimensionName}.ts\`)
- Expose view (\`DimMap_${dimensionName}_Int_V1.ts\`)
- Generated view files (ROW/EUDB)

## How Tested?

**Test Deployment**:
- Deployment ID: \`${deploymentId}\`
- Wizard: [ROW](${wizardUrlRow}) | [EUDB](${wizardUrlEudb})
- Status: ✅ All pipelines succeeded

**SCOPE Job Verification**:
- Job ID: \`${jobId}\`
- Row count: ${rowCount} (matches CSV)
- Values validated: ✅

## Nitro V2 Testing Info

N/A - Standard dimension only, no pipeline changes.

## Follow-up Work

**PLSInterfaces Contract**: #${plsAdoId} (blocked until this PR merges)
`;

  // Save PR description to temp file
  const repoRoot = findRepoRoot();
  const tmpDir = join(repoRoot, ".tmp");
  if (!existsSync(tmpDir)) {
    mkdirSync(tmpDir, { recursive: true });
  }
  const tempFile = join(tmpDir, "temp-dimension-pr-desc.md");
  writeFileSync(tempFile, prDesc);

  console.log("Creating PR with ADO links...");

  // Create PR with linked work items and labels
  const workItemIds = requestAdoId ? `${plsAdoId},${requestAdoId}` : plsAdoId;

  try {
    const pr = await cmdCreatePr({
      title: `Add IDEAS${dimensionName} standard dimension`,
      descriptionFile: tempFile,
      targetBranch: "master",
      workItemIds,
      labels: "alwayson,dimension",
    });

    console.log(`\n\x1b[32m✅ PR created successfully\x1b[0m`);
    console.log(`PR ID: ${pr.pullRequestId}`);
    console.log(`URL: ${pr.repository?.webUrl}/pullrequest/${pr.pullRequestId}`);
  } finally {
    // Clean up temp file
    try {
      unlinkSync(tempFile);
    } catch {
      // Ignore cleanup errors
    }
  }
}
