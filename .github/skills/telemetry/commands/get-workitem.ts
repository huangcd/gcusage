/**
 * get-workitem command
 */

import { getWorkItem, getWorkItemComments, type WorkItem } from "../lib/ado-client";

export interface GetWorkItemArgs {
  id: number;
  expandRelations?: boolean;
  raw?: boolean;
}

export async function cmdGetWorkitem(args: GetWorkItemArgs): Promise<WorkItem> {
  console.log(`\n🔄 Getting work item #${args.id}...`);
  
  const workItem = await getWorkItem(args.id, {}, args.expandRelations);
  
  if (args.raw) {
    console.log(JSON.stringify(workItem, null, 2));
    return workItem;
  }
  
  // Format output
  console.log(`\n${"=".repeat(50)}`);
  console.log(`📋 Work Item #${workItem.id}`);
  console.log(`${"=".repeat(50)}`);
  console.log(`Title:    ${workItem.fields["System.Title"]}`);
  console.log(`Type:     ${workItem.fields["System.WorkItemType"]}`);
  console.log(`State:    ${workItem.fields["System.State"]}`);
  console.log(`Assigned: ${workItem.fields["System.AssignedTo"]?.displayName || "Unassigned"}`);
  console.log(`Created:  ${workItem.fields["System.CreatedDate"]}`);
  console.log(`URL:      ${workItem._links.html.href}`);
  
  // Show description (full by default)
  if (workItem.fields["System.Description"]) {
    const desc = workItem.fields["System.Description"].replace(/<[^>]+>/g, "");
    console.log(`\nDescription:\n${desc}`);
  }

  // Show attachments if expanded
  if (args.expandRelations && workItem.relations) {
    const attachments = workItem.relations.filter(r => r.rel === "AttachedFile");
    if (attachments.length > 0) {
      console.log(`\n📎 Attachments (${attachments.length}):`);
      for (const att of attachments) {
        const size = Math.round((att.attributes.resourceSize || 0) / 1024 * 100) / 100;
        console.log(`  - ${att.attributes.name} (${size} KB)`);
      }
    }
  }

  // Show comments
  try {
    const commentsResponse = await getWorkItemComments(args.id);
    if (commentsResponse.count > 0) {
      console.log(`\n💬 Comments (${commentsResponse.count}):`);
      for (const comment of commentsResponse.comments) {
        const text = comment.text.replace(/<[^>]+>/g, "");
        const date = new Date(comment.createdDate).toLocaleString();
        console.log(`\n  [${date}] ${comment.createdBy.displayName}:`);
        console.log(`  ${text}`);
      }
    }
  } catch (error) {
    // Silently ignore if comments API fails (some work items may not support comments)
  }

  return workItem;
}
