/**
 * query-workitems command
 */

import { queryWorkItems, getWorkItemsBatch, type WorkItem } from "../lib/ado-client";

export interface QueryWorkItemsArgs {
  query: string;
  maxResults?: number;
}

export async function cmdQueryWorkitems(args: QueryWorkItemsArgs): Promise<WorkItem[]> {
  console.log(`\n🔍 Executing WIQL query...`);
  
  const result = await queryWorkItems(args.query);
  const ids = result.workItems.map(wi => wi.id).slice(0, args.maxResults || 20);
  
  console.log(`Found ${result.workItems.length} work items (showing ${ids.length})`);
  
  if (ids.length === 0) {
    return [];
  }
  
  // Fetch details
  const workItems = await getWorkItemsBatch(ids);
  
  console.log("");
  for (const wi of workItems) {
    const state = wi.fields["System.State"];
    const stateIcon = state === "Active" ? "🟢" : state === "Closed" ? "⚫" : "🟡";
    console.log(`  ${stateIcon} #${wi.id}: ${wi.fields["System.Title"]}`);
  }
  
  return workItems;
}
