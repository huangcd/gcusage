/**
 * update-workitem command
 */

import { updateWorkItem, getWorkItem, type WorkItem, type UpdateWorkItemOptions } from "../lib/ado-client";
import { existsSync, readFileSync } from "fs";

export interface UpdateWorkItemArgs {
  id: number;
  title?: string;
  description?: string;
  descriptionFile?: string;
  state?: string;
  assignedTo?: string;
  priority?: number;
  tags?: string;
  comment?: string;
  commentFile?: string;
  linkBranch?: string;
  linkRepository?: string;
  linkProject?: string;
}

export async function cmdUpdateWorkitem(args: UpdateWorkItemArgs): Promise<WorkItem> {
  console.log(`\n🔄 Updating work item #${args.id}...`);
  
  // Load description from file if specified
  let description = args.description;
  if (args.descriptionFile && existsSync(args.descriptionFile)) {
    description = readFileSync(args.descriptionFile, "utf-8");
    console.log(`Loaded description from: ${args.descriptionFile}`);
  }
  
  // Load comment from file if specified
  let comment = args.comment;
  if (args.commentFile && existsSync(args.commentFile)) {
    comment = readFileSync(args.commentFile, "utf-8");
    console.log(`Loaded comment from: ${args.commentFile}`);
  }
  
  const options: UpdateWorkItemOptions = {
    id: args.id,
    title: args.title,
    description,
    state: args.state,
    assignedTo: args.assignedTo,
    priority: args.priority,
    tags: args.tags,
    comment,
  };
  
  // Check if any updates provided
  const hasUpdates = args.title || description || args.state || args.assignedTo || 
                     args.priority || args.tags || comment;
  
  if (!hasUpdates) {
    console.log(`No updates specified, fetching current state...`);
    return getWorkItem(args.id);
  }
  
  const workItem = await updateWorkItem(options);
  
  console.log(`\n✅ Work item #${workItem.id} updated successfully`);
  console.log(`State: ${workItem.fields["System.State"]}`);
  console.log(`URL:   ${workItem._links.html.href}`);
  
  return workItem;
}
