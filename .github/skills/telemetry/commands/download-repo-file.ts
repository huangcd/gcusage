/**
 * download-repo-file command
 * 
 * Downloads a file from an Azure DevOps Git repository.
 * Supports direct parameters or parsing from ADO URL.
 * 
 * Examples:
 *   bun helix.ts download-repo-file --repository PLSMetrics --path /sources/dev/Resources/Dimensions/IDEAsOutcomeCatalog.csv
 *   bun helix.ts download-repo-file --url "https://o365exchange.visualstudio.com/O365%20Core/_git/PLSMetrics?path=..."
 *   bun helix.ts download-repo-file --repository PLSMetrics --path /file.csv --raw
 */

import { downloadRepoFile, parseRepoFileUrl, type DownloadRepoFileOptions } from "../lib/ado-client";
import { existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";

export interface DownloadRepoFileArgs {
  /** Azure DevOps repository URL (alternative to individual parameters) */
  url?: string;
  /** Repository name (e.g., PLSMetrics, NitroUMDP) */
  repository?: string;
  /** Path to file in repository (e.g., /sources/dev/Resources/file.csv) */
  path?: string;
  /** Branch name (default: master) */
  branch?: string;
  /** Full version reference (GB=branch, GC=commit, GT=tag) */
  version?: string;
  /** Project name (default: O365 Core) */
  project?: string;
  /** Local output path for downloaded file */
  outputPath?: string;
  /** Output directory (uses original filename) */
  outputDir?: string;
  /** Return content as string instead of saving to disk */
  raw?: boolean;
}

export interface DownloadRepoFileResult {
  success: boolean;
  content?: string;
  outputPath?: string;
  size: number;
  sizeKB: number;
}

export async function cmdDownloadRepoFile(args: DownloadRepoFileArgs): Promise<DownloadRepoFileResult> {
  let options: DownloadRepoFileOptions;

  // Parse from URL if provided
  if (args.url) {
    console.log(`\n Parsing URL: ${args.url}`);
    const parsed = parseRepoFileUrl(args.url);
    if (!parsed) {
      throw new Error("Failed to parse repository URL. Check the URL format.");
    }
    options = {
      repository: args.repository || parsed.repository,
      path: args.path || parsed.path,
      version: args.version || parsed.version,
      project: args.project || parsed.project,
      branch: args.branch,
    };
    console.log(`  Repository: ${options.repository}`);
    console.log(`  Path: ${options.path}`);
    console.log(`  Project: ${options.project || "O365 Core"}`);
    console.log(`  Version: ${options.version || options.branch || "master"}`);
  } else {
    // Use direct parameters
    if (!args.repository) {
      throw new Error("Repository is required. Use --repository or --url parameter.");
    }
    if (!args.path) {
      throw new Error("Path is required. Use --path or --url parameter.");
    }
    options = {
      repository: args.repository,
      path: args.path,
      branch: args.branch,
      version: args.version,
      project: args.project,
    };
  }

  console.log(`\n Downloading file from repository...`);
  console.log(`  Repository: ${options.repository}`);
  console.log(`  Path: ${options.path}`);
  console.log(`  Branch: ${options.branch || options.version || "master"}`);

  if (args.raw) {
    // Return content as string
    const result = await downloadRepoFile(options, undefined, true);
    const sizeKB = Math.round(result.size / 1024 * 100) / 100;
    console.log(`\n File content retrieved (${sizeKB} KB)`);
    return {
      success: true,
      content: result.content,
      size: result.size,
      sizeKB,
    };
  }

  // Determine output path
  let outputPath = args.outputPath;
  if (!outputPath) {
    const fileName = options.path.split("/").pop() || "downloaded_file";
    if (args.outputDir) {
      if (!existsSync(args.outputDir)) {
        mkdirSync(args.outputDir, { recursive: true });
      }
      outputPath = join(args.outputDir, fileName);
    } else {
      outputPath = fileName;
    }
  } else {
    // Ensure parent directory exists
    const parentDir = dirname(outputPath);
    if (parentDir && parentDir !== "." && !existsSync(parentDir)) {
      mkdirSync(parentDir, { recursive: true });
    }
  }

  const result = await downloadRepoFile(options, outputPath, false);
  const sizeKB = Math.round(result.size / 1024 * 100) / 100;

  console.log(`\n File downloaded successfully`);
  console.log(`  Path: ${result.outputPath}`);
  console.log(`  Size: ${sizeKB} KB`);

  return {
    success: true,
    outputPath: result.outputPath,
    size: result.size,
    sizeKB,
  };
}
