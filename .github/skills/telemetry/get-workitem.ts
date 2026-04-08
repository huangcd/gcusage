#!/usr/bin/env bun
/**
 * Bun prototype: get-workitem
 * Tests Azure DevOps REST API with az cli token
 */

import { $ } from "bun";

interface WorkItem {
  id: number;
  fields: {
    "System.Title": string;
    "System.WorkItemType": string;
    "System.State": string;
    "System.AssignedTo"?: { displayName: string };
    "System.CreatedDate": string;
    "System.Description"?: string;
  };
  _links: {
    html: { href: string };
  };
}

async function getAzureToken(): Promise<string> {
  const ADO_RESOURCE_ID = "499b84ac-1321-427f-aa17-267ca6975798";
  
  // Use az cli to get token (cross-platform, no extra deps)
  const result = await $`az account get-access-token --resource ${ADO_RESOURCE_ID} --query accessToken -o tsv`.text();
  return result.trim();
}

async function getWorkItem(id: number): Promise<WorkItem | null> {
  const org = "https://o365exchange.visualstudio.com";
  const project = "IDEAs";
  
  console.log(`\n🔄 Getting work item #${id}...`);
  
  try {
    const token = await getAzureToken();
    
    const url = `${org}/${project}/_apis/wit/workitems/${id}?api-version=7.0`;
    
    const response = await fetch(url, {
      headers: {
        "Authorization": `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const workItem: WorkItem = await response.json();
    return workItem;
  } catch (error) {
    console.error(`❌ Error: ${error}`);
    return null;
  }
}

function formatWorkItem(workItem: WorkItem): void {
  console.log(`\n${"=".repeat(50)}`);
  console.log(`📋 Work Item #${workItem.id}`);
  console.log(`${"=".repeat(50)}`);
  console.log(`Title:    ${workItem.fields["System.Title"]}`);
  console.log(`Type:     ${workItem.fields["System.WorkItemType"]}`);
  console.log(`State:    ${workItem.fields["System.State"]}`);
  console.log(`Assigned: ${workItem.fields["System.AssignedTo"]?.displayName || "Unassigned"}`);
  console.log(`Created:  ${workItem.fields["System.CreatedDate"]}`);
  console.log(`URL:      ${workItem._links.html.href}`);
  
  if (workItem.fields["System.Description"]) {
    const desc = workItem.fields["System.Description"]
      .replace(/<[^>]+>/g, "")
      .substring(0, 200);
    console.log(`\nDescription:\n${desc}...`);
  }
}

// Main
const args = process.argv.slice(2);
const idArg = args.find(a => a.startsWith("--id=") || a.startsWith("-Id="));
const id = idArg ? parseInt(idArg.split("=")[1]) : parseInt(args[0]) || 6807841;

console.log("🚀 Bun + Azure DevOps Prototype");
console.log(`   Bun version: ${Bun.version}`);
console.log(`   Platform: ${process.platform}`);

const startTime = performance.now();

const workItem = await getWorkItem(id);
if (workItem) {
  formatWorkItem(workItem);
}

const duration = ((performance.now() - startTime) / 1000).toFixed(2);
console.log(`\n✅ Completed in ${duration}s`);
