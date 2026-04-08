/**
 * create-plsinterfaces-ado: Creates an ADO task for updating PLSInterfaces extensions with propagated dimensions.
 *
 * Creates an Azure DevOps work item for PLSInterfaces extension updates
 * after dimension propagation to pipeline assets. Supports batch operations
 * for multiple dimensions and multiple extensions.
 */

import { cmdCreateWorkitem } from "./create-workitem";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";

export interface CreatePlsinterfacesAdoOptions {
  dimensionNames: string[];
  extensionNames: string[];
  parentAdoId?: string;
  prId?: string;
}

// GitHub Copilot's service principal uniqueName
const COPILOT_IDENTITY = "66dda6c5-07d0-4484-9979-116241219397@72f988bf-86f1-41af-91ab-2d7cd011db47";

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

export async function cmdCreatePlsinterfacesAdo(options: CreatePlsinterfacesAdoOptions): Promise<void> {
  const { dimensionNames, extensionNames, parentAdoId, prId } = options;

  if (!dimensionNames || dimensionNames.length === 0) {
    throw new Error("At least one dimension name is required. Use --dimension-names <name1,name2,...>");
  }
  if (!extensionNames || extensionNames.length === 0) {
    throw new Error("At least one extension name is required. Use --extension-names <ext1,ext2,...>");
  }

  // Build display strings
  const dimensionDisplay = dimensionNames.map((d) => `IDEAS${d}`).join(", ");
  const extensionDisplay = extensionNames.join(", ");

  console.log("\x1b[36mCreating PLSInterfaces ADO for dimension propagation:\x1b[0m");
  console.log(`  Dimensions: ${dimensionDisplay}`);
  console.log(`  Extensions: ${extensionDisplay}`);

  // Build title
  let title: string;
  if (dimensionNames.length === 1 && extensionNames.length === 1) {
    title = `Update PLSInterfaces extensions for IDEAS${dimensionNames[0]} dimension (propagated to ${extensionNames[0]})`;
  } else if (dimensionNames.length === 1) {
    title = `Update PLSInterfaces extensions for IDEAS${dimensionNames[0]} dimension (${extensionNames.length} extensions)`;
  } else if (extensionNames.length === 1) {
    title = `Update PLSInterfaces extensions for ${dimensionNames.length} dimensions (propagated to ${extensionNames[0]})`;
  } else {
    title = `Update PLSInterfaces extensions for ${dimensionNames.length} dimensions (${extensionNames.length} extensions)`;
  }

  // Load template
  const repoRoot = findRepoRoot();
  const templateFile = join(repoRoot, ".github/skills/udm-dimension-propagation/templates/pls-extension-task-template.html");

  if (!existsSync(templateFile)) {
    throw new Error(`Template file not found: ${templateFile}`);
  }

  let templateContent = readFileSync(templateFile, "utf-8");

  // Build dimension list HTML
  const dimensionListHtml = dimensionNames.map((d) => `<li><strong>IDEAS${d}</strong></li>`).join("\n");

  // Build extension list HTML
  const extensionListHtml = extensionNames.map((e) => `<li><code>${e}</code></li>`).join("\n");

  // Build checklist matrix HTML
  const matrixRows = extensionNames.map((ext) => {
    const dimList = dimensionNames.map((d) => `IDEAS${d}`).join(", ");
    return `<tr><td><code>${ext}</code></td><td>${dimList}</td><td>[ ] Pending</td></tr>`;
  });
  const checklistMatrixHtml = matrixRows.join("\n");

  // Replace placeholders
  templateContent = templateContent.replace(/\{DimensionList\}/g, dimensionListHtml);
  templateContent = templateContent.replace(/\{ExtensionList\}/g, extensionListHtml);
  templateContent = templateContent.replace(/\{ChecklistMatrix\}/g, checklistMatrixHtml);
  templateContent = templateContent.replace(/\{ParentAdoId\}/g, parentAdoId || "N/A");
  templateContent = templateContent.replace(/\{PrId\}/g, prId || "TBD");

  // Save to temp file
  const tmpDir = join(repoRoot, ".tmp");
  if (!existsSync(tmpDir)) {
    mkdirSync(tmpDir, { recursive: true });
  }
  const tempDescFile = join(tmpDir, "pls-extension-ado-description.html");
  writeFileSync(tempDescFile, templateContent);

  // Create the ADO work item
  const workItem = await cmdCreateWorkitem({
    type: "Task",
    title,
    descriptionFile: tempDescFile,
    areaPath: "IDEAs\\Intelligence Platform\\UDP",
    tags: "AlwaysOn;Dimension;PLSInterfaces;Propagation",
    state: "Active",
    assignedTo: COPILOT_IDENTITY,
    linkBranch: "master",
    linkRepository: "PLSInterfaces",
  });

  console.log(`\n\x1b[32m✅ Created PLSInterfaces Extension ADO: #${workItem.id}\x1b[0m`);
  console.log(`   URL: https://o365exchange.visualstudio.com/IDEAs/_workitems/edit/${workItem.id}`);
}
