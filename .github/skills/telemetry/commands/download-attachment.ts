/**
 * download-attachment command
 */

import { getWorkItem, downloadAttachment } from "../lib/ado-client";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";

export interface DownloadAttachmentArgs {
  id: number;
  outputDir?: string;
  fileName?: string;
  listOnly?: boolean;
}

export async function cmdDownloadAttachment(args: DownloadAttachmentArgs): Promise<void> {
  console.log(`\n📎 Fetching attachments for work item #${args.id}...`);
  
  const workItem = await getWorkItem(args.id, {}, true);
  
  const attachments = workItem.relations?.filter(r => r.rel === "AttachedFile") || [];
  
  if (attachments.length === 0) {
    console.log(`No attachments found on work item #${args.id}`);
    return;
  }
  
  console.log(`\nFound ${attachments.length} attachment(s):`);
  
  for (const att of attachments) {
    const name = att.attributes.name || "unknown";
    const size = Math.round((att.attributes.resourceSize || 0) / 1024 * 100) / 100;
    console.log(`  - ${name} (${size} KB)`);
    
    if (args.listOnly) continue;
    
    // Filter by filename if specified
    if (args.fileName && name !== args.fileName) continue;
    
    // Create output directory
    const outputDir = args.outputDir || ".";
    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }
    
    const outputPath = join(outputDir, name);
    
    console.log(`    Downloading to: ${outputPath}...`);
    await downloadAttachment(att.url, outputPath);
    console.log(`    ✅ Saved`);
  }
  
  if (args.listOnly) {
    console.log(`\nUse without --list-only to download files.`);
  }
}
