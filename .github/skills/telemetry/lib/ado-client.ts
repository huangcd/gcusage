/**
 * Azure DevOps REST API Client
 */

import { getAdoHeaders, getAdoPatchHeaders } from "./azure-auth";
import { getRepoNameFromRemote, getProjectFromRemote } from "./git-utils";

export interface AdoConfig {
  org: string;
  project: string;
  repository?: string;
}

export const DEFAULT_ADO_CONFIG: AdoConfig = {
  org: "https://o365exchange.visualstudio.com",
  project: "IDEAs",
  repository: "NitroUMDP",
};

export const CODE_PROJECT = "O365 Core";

/**
 * Resolve the repository config for PR operations.
 * Priority: explicit config > git remote detection > fallback "NitroUMDP"
 */
async function resolveRepoConfig(config: Partial<AdoConfig> = {}): Promise<{ org: string; project: string; repository: string }> {
  const org = config.org || DEFAULT_ADO_CONFIG.org;
  let project = config.project || (await getProjectFromRemote()) || CODE_PROJECT;
  let repository = config.repository || (await getRepoNameFromRemote()) || "NitroUMDP";
  return { org, project, repository };
}

// ============== Work Items ==============

export interface WorkItem {
  id: number;
  rev: number;
  fields: {
    "System.Title": string;
    "System.WorkItemType": string;
    "System.State": string;
    "System.AssignedTo"?: { displayName: string; uniqueName: string };
    "System.CreatedDate": string;
    "System.Description"?: string;
    "System.Tags"?: string;
    [key: string]: unknown;
  };
  relations?: Array<{
    rel: string;
    url: string;
    attributes: { name?: string; resourceSize?: number };
  }>;
  _links: { html: { href: string } };
}

export async function getWorkItem(
  id: number,
  config: Partial<AdoConfig> = {},
  expandRelations = false
): Promise<WorkItem> {
  const cfg = { ...DEFAULT_ADO_CONFIG, ...config };
  const headers = await getAdoHeaders();
  
  let url = `${cfg.org}/${cfg.project}/_apis/wit/workitems/${id}?api-version=7.0`;
  if (expandRelations) {
    url += "&$expand=relations";
  }
  
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Failed to get work item #${id}: ${response.status} ${response.statusText}`);
  }
  
  return response.json();
}

export interface CreateWorkItemOptions {
  type: "Bug" | "Feature" | "User Story" | "Task" | "Epic";
  title: string;
  description?: string;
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

export async function createWorkItem(
  options: CreateWorkItemOptions,
  config: Partial<AdoConfig> = {}
): Promise<WorkItem> {
  const cfg = { ...DEFAULT_ADO_CONFIG, ...config };
  const headers = await getAdoPatchHeaders();
  
  const patchOps: Array<{ op: string; path: string; value: unknown }> = [];
  
  patchOps.push({ op: "add", path: "/fields/System.Title", value: options.title });
  
  if (options.areaPath) {
    patchOps.push({ op: "add", path: "/fields/System.AreaPath", value: options.areaPath });
  }
  if (options.iterationPath) {
    patchOps.push({ op: "add", path: "/fields/System.IterationPath", value: options.iterationPath });
  }
  if (options.description) {
    patchOps.push({ op: "add", path: "/fields/System.Description", value: options.description });
  }
  if (options.priority) {
    patchOps.push({ op: "add", path: "/fields/Microsoft.VSTS.Common.Priority", value: options.priority });
  }
  if (options.severity) {
    patchOps.push({ op: "add", path: "/fields/Microsoft.VSTS.Common.Severity", value: options.severity });
  }
  if (options.tags) {
    patchOps.push({ op: "add", path: "/fields/System.Tags", value: options.tags });
  }
  
  const encodedType = encodeURIComponent(options.type);
  const url = `${cfg.org}/${cfg.project}/_apis/wit/workitems/$${encodedType}?api-version=7.0`;
  
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(patchOps),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create work item: ${error}`);
  }
  
  return response.json();
}

export interface UpdateWorkItemOptions {
  id: number;
  title?: string;
  description?: string;
  state?: string;
  assignedTo?: string;
  priority?: number;
  tags?: string;
  comment?: string;
  linkBranch?: string;
  linkRepository?: string;
  linkProject?: string;
}

export async function updateWorkItem(
  options: UpdateWorkItemOptions,
  config: Partial<AdoConfig> = {}
): Promise<WorkItem> {
  const cfg = { ...DEFAULT_ADO_CONFIG, ...config };
  const headers = await getAdoPatchHeaders();
  
  const patchOps: Array<{ op: string; path: string; value: unknown }> = [];
  
  if (options.title) {
    patchOps.push({ op: "replace", path: "/fields/System.Title", value: options.title });
  }
  if (options.description) {
    patchOps.push({ op: "replace", path: "/fields/System.Description", value: options.description });
  }
  if (options.state) {
    patchOps.push({ op: "replace", path: "/fields/System.State", value: options.state });
  }
  if (options.assignedTo) {
    patchOps.push({ op: "replace", path: "/fields/System.AssignedTo", value: options.assignedTo });
  }
  if (options.priority) {
    patchOps.push({ op: "replace", path: "/fields/Microsoft.VSTS.Common.Priority", value: options.priority });
  }
  if (options.tags) {
    patchOps.push({ op: "replace", path: "/fields/System.Tags", value: options.tags });
  }
  if (options.comment) {
    patchOps.push({ op: "add", path: "/fields/System.History", value: options.comment });
  }
  
  if (patchOps.length === 0) {
    // Just get the work item if no updates
    return getWorkItem(options.id, config);
  }
  
  const url = `${cfg.org}/${cfg.project}/_apis/wit/workitems/${options.id}?api-version=7.0`;
  
  const response = await fetch(url, {
    method: "PATCH",
    headers,
    body: JSON.stringify(patchOps),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to update work item: ${error}`);
  }
  
  return response.json();
}

export interface WiqlResult {
  workItems: Array<{ id: number; url: string }>;
}

export async function queryWorkItems(
  wiql: string,
  config: Partial<AdoConfig> = {}
): Promise<WiqlResult> {
  const cfg = { ...DEFAULT_ADO_CONFIG, ...config };
  const headers = await getAdoHeaders();
  
  const url = `${cfg.org}/${cfg.project}/_apis/wit/wiql?api-version=7.0`;
  
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({ query: wiql }),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`WIQL query failed: ${error}`);
  }
  
  return response.json();
}

export async function getWorkItemsBatch(
  ids: number[],
  config: Partial<AdoConfig> = {}
): Promise<WorkItem[]> {
  if (ids.length === 0) return [];
  
  const cfg = { ...DEFAULT_ADO_CONFIG, ...config };
  const headers = await getAdoHeaders();
  
  const url = `${cfg.org}/${cfg.project}/_apis/wit/workitems?ids=${ids.join(",")}&api-version=7.0`;
  
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Failed to get work items: ${response.statusText}`);
  }
  
  const result = await response.json();
  return result.value || [];
}

// ============== Pull Requests ==============

export interface PullRequest {
  pullRequestId: number;
  title: string;
  description: string;
  status: string;
  sourceRefName: string;
  targetRefName: string;
  createdBy: { displayName: string };
  repository: { webUrl: string };
  _links: { html: { href: string } };
}

export async function getPullRequestByBranch(
  sourceBranch: string,
  config: Partial<AdoConfig> = {}
): Promise<PullRequest | null> {
  const cfg = await resolveRepoConfig(config);
  const headers = await getAdoHeaders();
  
  // Get repo info
  const repoUrl = `${cfg.org}/${cfg.project}/_apis/git/repositories/${cfg.repository}?api-version=7.0`;
  const repoResponse = await fetch(repoUrl, { headers });
  if (!repoResponse.ok) return null;
  
  const repo = await repoResponse.json();
  
  const url = `${cfg.org}/${cfg.project}/_apis/git/repositories/${repo.id}/pullrequests?searchCriteria.sourceRefName=refs/heads/${sourceBranch}&searchCriteria.status=active&api-version=7.0`;
  
  const response = await fetch(url, { headers });
  if (!response.ok) return null;
  
  const result = await response.json();
  return result.value?.[0] || null;
}

export interface CreatePrOptions {
  title: string;
  description: string;
  sourceBranch: string;
  targetBranch?: string;
  isDraft?: boolean;
  workItemIds?: number[];
  labels?: string[];
}

export async function createPullRequest(
  options: CreatePrOptions,
  config: Partial<AdoConfig> = {}
): Promise<PullRequest> {
  const cfg = await resolveRepoConfig(config);
  const headers = await getAdoHeaders();
  
  // Get repo info
  const repoUrl = `${cfg.org}/${cfg.project}/_apis/git/repositories/${cfg.repository}?api-version=7.0`;
  const repoResponse = await fetch(repoUrl, { headers });
  if (!repoResponse.ok) {
    throw new Error(`Failed to get repository info for ${cfg.repository} in ${cfg.project}`);
  }
  const repo = await repoResponse.json();
  
  console.log(`Using repository: ${cfg.repository} (project: ${cfg.project})`);
  
  // Create PR
  const createUrl = `${cfg.org}/${cfg.project}/_apis/git/repositories/${repo.id}/pullrequests?api-version=7.0`;
  
  const body: Record<string, unknown> = {
    sourceRefName: `refs/heads/${options.sourceBranch}`,
    targetRefName: `refs/heads/${options.targetBranch || "master"}`,
    title: options.title,
    description: options.description,
    isDraft: options.isDraft || false,
  };
  
  // Link work items to PR if specified
  if (options.workItemIds && options.workItemIds.length > 0) {
    body.workItemRefs = options.workItemIds.map((id) => ({ id: String(id) }));
  }
  
  const response = await fetch(createUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to create PR: ${error}`);
  }
  
  return response.json();
}

export async function updatePrDescription(
  prId: number,
  description: string,
  title?: string,
  config: Partial<AdoConfig> = {}
): Promise<PullRequest> {
  const cfg = await resolveRepoConfig(config);
  const headers = await getAdoHeaders();
  
  // Get repo info
  const repoUrl = `${cfg.org}/${cfg.project}/_apis/git/repositories/${cfg.repository}?api-version=7.0`;
  const repoResponse = await fetch(repoUrl, { headers });
  const repo = await repoResponse.json();
  
  const encodedProject = encodeURIComponent(cfg.project);
  const url = `${cfg.org}/${encodedProject}/_apis/git/repositories/${repo.id}/pullrequests/${prId}?api-version=7.0`;
  
  const body: { description: string; title?: string } = { description };
  if (title) body.title = title;
  
  const response = await fetch(url, {
    method: "PATCH",
    headers,
    body: JSON.stringify(body),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to update PR: ${error}`);
  }
  
  return response.json();
}

// ============== PR Threads ==============

export interface PrThread {
  id: number;
  status: string;
  comments: Array<{
    id: number;
    content: string;
    author: { displayName: string };
    commentType: string;
  }>;
  threadContext?: {
    filePath: string;
    rightFileStart?: { line: number };
  };
}

export async function getPrThreads(
  prId: number,
  config: Partial<AdoConfig> = {}
): Promise<PrThread[]> {
  const cfg = await resolveRepoConfig(config);
  const headers = await getAdoHeaders();
  
  // Get repo info
  const repoUrl = `${cfg.org}/${cfg.project}/_apis/git/repositories/${cfg.repository}?api-version=7.0`;
  const repoResponse = await fetch(repoUrl, { headers });
  const repo = await repoResponse.json();
  
  const url = `${cfg.org}/${cfg.project}/_apis/git/repositories/${repo.id}/pullRequests/${prId}/threads?api-version=7.0`;
  
  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Failed to get PR threads: ${response.statusText}`);
  }
  
  const result = await response.json();
  return result.value || [];
}

export interface AddPrCommentOptions {
  prId: number;
  content: string;
  filePath?: string;
  lineNumber?: number;
  lineStart?: number;
  lineEnd?: number;
  status?: "active" | "closed" | "fixed" | "wontFix";
}

export async function addPrComment(
  options: AddPrCommentOptions,
  config: Partial<AdoConfig> = {}
): Promise<PrThread> {
  const cfg = await resolveRepoConfig(config);
  const headers = await getAdoHeaders();
  
  // Get repo info
  const repoUrl = `${cfg.org}/${cfg.project}/_apis/git/repositories/${cfg.repository}?api-version=7.0`;
  const repoResponse = await fetch(repoUrl, { headers });
  const repo = await repoResponse.json();
  
  const body: {
    comments: Array<{ parentCommentId: number; content: string; commentType: number }>;
    status: number;
    threadContext?: { filePath: string; rightFileStart?: { line: number; offset: number }; rightFileEnd?: { line: number; offset: number } };
  } = {
    comments: [
      { parentCommentId: 0, content: options.content, commentType: 1 }
    ],
    status: options.status === "closed" || options.status === "fixed" || options.status === "wontFix" ? 2 : 1,
  };
  
  if (options.filePath) {
    body.threadContext = { filePath: options.filePath };
    if (options.lineNumber) {
      body.threadContext.rightFileStart = { line: options.lineNumber, offset: 1 };
      body.threadContext.rightFileEnd = { line: options.lineNumber, offset: 100 };
    } else if (options.lineStart && options.lineEnd) {
      body.threadContext.rightFileStart = { line: options.lineStart, offset: 1 };
      body.threadContext.rightFileEnd = { line: options.lineEnd, offset: 100 };
    }
  }
  
  const url = `${cfg.org}/${cfg.project}/_apis/git/repositories/${repo.id}/pullRequests/${options.prId}/threads?api-version=7.0`;
  
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Failed to add comment: ${error}`);
  }
  
  return response.json();
}

// ============== Attachments ==============

export interface Attachment {
  rel: string;
  url: string;
  attributes: {
    name: string;
    resourceSize: number;
  };
}

export async function downloadAttachment(
  attachmentUrl: string,
  outputPath: string
): Promise<void> {
  const headers = await getAdoHeaders();
  
  const response = await fetch(attachmentUrl, { headers });
  if (!response.ok) {
    throw new Error(`Failed to download attachment: ${response.statusText}`);
  }
  
  const buffer = await response.arrayBuffer();
  await Bun.write(outputPath, buffer);
}

export async function uploadImage(
  imagePath: string,
  config: Partial<AdoConfig> = {}
): Promise<string> {
  const cfg = { org: DEFAULT_ADO_CONFIG.org, project: CODE_PROJECT, ...config };
  
  const file = Bun.file(imagePath);
  if (!(await file.exists())) {
    throw new Error(`Image file not found: ${imagePath}`);
  }
  
  const fileName = imagePath.split(/[/\\]/).pop() || "image.png";
  const imageBytes = await file.arrayBuffer();
  
  const headers = await getAdoHeaders("application/octet-stream");
  const url = `${cfg.org}/${cfg.project}/_apis/wit/attachments?fileName=${encodeURIComponent(fileName)}&api-version=7.0`;
  
  const response = await fetch(url, {
    method: "POST",
    headers,
    body: imageBytes,
  });
  
  if (!response.ok) {
    throw new Error(`Failed to upload image: ${response.statusText}`);
  }
  
  const result = await response.json();
  return result.url;
}

// ============== Repository Files ==============

export interface DownloadRepoFileOptions {
  repository: string;
  path: string;
  branch?: string;
  version?: string;
  project?: string;
}

export interface DownloadRepoFileResult {
  content?: string;
  outputPath?: string;
  size: number;
}

/**
 * Download a file from an Azure DevOps Git repository
 */
export async function downloadRepoFile(
  options: DownloadRepoFileOptions,
  outputPath?: string,
  raw = false,
  config: Partial<AdoConfig> = {}
): Promise<DownloadRepoFileResult> {
  const cfg = { org: DEFAULT_ADO_CONFIG.org, project: options.project || CODE_PROJECT, ...config };
  const headers = await getAdoHeaders();

  // Ensure path starts with /
  let filePath = options.path;
  if (!filePath.startsWith("/")) {
    filePath = "/" + filePath;
  }

  // Build version descriptor
  let versionDescriptor = "";
  if (options.version) {
    // Parse version type: GB=branch, GC=commit, GT=tag
    if (options.version.startsWith("GB")) {
      versionDescriptor = `&versionType=branch&version=${options.version.substring(2)}`;
    } else if (options.version.startsWith("GC")) {
      versionDescriptor = `&versionType=commit&version=${options.version.substring(2)}`;
    } else if (options.version.startsWith("GT")) {
      versionDescriptor = `&versionType=tag&version=${options.version.substring(2)}`;
    } else {
      // Assume branch name
      versionDescriptor = `&versionType=branch&version=${options.version}`;
    }
  } else if (options.branch) {
    versionDescriptor = `&versionType=branch&version=${options.branch}`;
  } else {
    versionDescriptor = "&versionType=branch&version=master";
  }

  const encodedPath = encodeURIComponent(filePath);
  const url = `${cfg.org}/${cfg.project}/_apis/git/repositories/${options.repository}/items?path=${encodedPath}&download=true${versionDescriptor}&api-version=7.0`;

  const response = await fetch(url, { headers });
  if (!response.ok) {
    const status = response.status;
    if (status === 404) {
      throw new Error(`File or repository not found: ${options.repository}${filePath}`);
    } else if (status === 401 || status === 403) {
      throw new Error(`Access denied to repository: ${options.repository}`);
    }
    throw new Error(`Failed to download file: ${response.status} ${response.statusText}`);
  }

  if (raw) {
    const content = await response.text();
    return { content, size: content.length };
  }

  const buffer = await response.arrayBuffer();
  const finalPath = outputPath || filePath.split("/").pop() || "downloaded_file";
  await Bun.write(finalPath, buffer);

  return { outputPath: finalPath, size: buffer.byteLength };
}

/**
 * Parse an ADO repository file URL into components
 */
export function parseRepoFileUrl(url: string): DownloadRepoFileOptions | null {
  try {
    // URL decode
    const decodedUrl = decodeURIComponent(url);

    let repository = "";
    let path = "";
    let version: string | undefined;
    let project: string | undefined;

    // Extract project: /Project/_git/ or /Project%20Name/_git/
    const projectMatch = decodedUrl.match(/\/([^/]+)\/_git\//);
    if (projectMatch) {
      project = projectMatch[1];
    }

    // Extract repository: /_git/RepoName? or /_git/RepoName/
    const repoMatch = decodedUrl.match(/\/_git\/([^\?/]+)/);
    if (repoMatch) {
      repository = repoMatch[1];
    }

    // Extract path from query string
    const pathMatch = decodedUrl.match(/path=([^&]+)/);
    if (pathMatch) {
      path = decodeURIComponent(pathMatch[1]);
    }

    // Extract version from query string
    const versionMatch = decodedUrl.match(/version=([^&]+)/);
    if (versionMatch) {
      version = versionMatch[1];
    }

    if (!repository || !path) {
      return null;
    }

    return { repository, path, version, project };
  } catch {
    return null;
  }
}

// ============== Work Item Comments ==============

export interface WorkItemComment {
  id: number;
  text: string;
  createdDate: string;
  createdBy: {
    displayName: string;
    uniqueName: string;
  };
  modifiedDate?: string;
  modifiedBy?: {
    displayName: string;
    uniqueName: string;
  };
}

export interface WorkItemCommentsResponse {
  count: number;
  comments: WorkItemComment[];
}

export async function getWorkItemComments(
  id: number,
  config: Partial<AdoConfig> = {}
): Promise<WorkItemCommentsResponse> {
  const cfg = { ...DEFAULT_ADO_CONFIG, ...config };
  const headers = await getAdoHeaders();

  const url = `${cfg.org}/${cfg.project}/_apis/wit/workitems/${id}/comments?api-version=7.0`;

  const response = await fetch(url, { headers });
  if (!response.ok) {
    throw new Error(`Failed to get comments for work item #${id}: ${response.status} ${response.statusText}`);
  }

  return response.json();
}
