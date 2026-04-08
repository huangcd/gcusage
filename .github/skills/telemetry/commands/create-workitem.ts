/**
 * create-workitem command
 */

import { createWorkItem, updateWorkItem, type WorkItem, type CreateWorkItemOptions } from "../lib/ado-client";
import { existsSync, readFileSync } from "fs";

export interface CreateWorkItemArgs {
  type: "Bug" | "Feature" | "User Story" | "Task" | "Epic";
  title: string;
  description?: string;
  descriptionFile?: string;
  assignedTo?: string;
  areaPath?: string;
  iterationPath?: string;
  priority?: number;
  severity?: string;
  tags?: string;
  state?: string;
  linkBranch?: string;
  linkRepository?: string;
  linkProject?: string;
}

export async function cmdCreateWorkitem(args: CreateWorkItemArgs): Promise<WorkItem> {
  console.log(`\n========================================`);
  console.log(`  CREATING WORK ITEM`);
  console.log(`========================================`);
  console.log(`Type:  ${args.type}`);
  console.log(`Title: ${args.title}`);
  console.log(`----------------------------------------`);
  
  // Load description from file if specified
  let description = args.description;
  if (args.descriptionFile) {
    if (existsSync(args.descriptionFile)) {
      description = readFileSync(args.descriptionFile, "utf-8");
      console.log(`Loaded description from: ${args.descriptionFile}`);
    } else {
      console.warn(`Description file not found: ${args.descriptionFile}`);
    }
  }
  
  const options: CreateWorkItemOptions = {
    type: args.type,
    title: args.title,
    description,
    areaPath: args.areaPath || "IDEAs\\Intelligence Platform\\Decision Engine\\TechExcellence",
    iterationPath: args.iterationPath || "IDEAs\\FY26",
    priority: args.priority,
    severity: args.severity,
    tags: args.tags,
  };
  
  const workItem = await createWorkItem(options);
  
  console.log(`\n========================================`);
  console.log(`  ✅ WORK ITEM CREATED SUCCESSFULLY`);
  console.log(`========================================`);
  console.log(`ID:  #${workItem.id}`);
  console.log(`URL: ${workItem._links.html.href}`);
  
  // Update with additional fields if needed
  if (args.assignedTo || args.state) {
    console.log(`\nUpdating additional fields...`);
    await updateWorkItem({
      id: workItem.id,
      assignedTo: args.assignedTo,
      state: args.state,
    });
    console.log(`Fields updated.`);
  }
  
  return workItem;
}
