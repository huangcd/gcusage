/**
 * validate-skill: Validate a skill for portability, quality, and specification compliance.
 *
 * Checks a skill directory for:
 * - Required frontmatter fields (name, description)
 * - Recommended fields (version)
 * - Absolute/hardcoded paths that break portability
 * - Repository-specific paths (info only)
 * - Content quality issues
 * - Cross-file consistency (duplicates, orphaned links, step numbering)
 */

import { existsSync, readdirSync, readFileSync, statSync } from "fs";
import { join, dirname, basename, relative } from "path";

export interface ValidateSkillOptions {
  path?: string;
  all?: boolean;
  strict?: boolean;
  checkPaths?: boolean;
  checkCrossFile?: boolean;
}

interface Issue {
  file: string;
  line: number;
  description: string;
  severity: "Error" | "Warning" | "Info";
  content?: string;
}

interface PathPattern {
  pattern: RegExp;
  description: string;
  severity: "Error" | "Warning" | "Info";
}

// Patterns that indicate absolute paths (problematic for portability)
const ABSOLUTE_PATH_PATTERNS: PathPattern[] = [
  { pattern: /[A-Z]:\\Users\\[^\\]+\\/i, description: "Windows user path", severity: "Error" },
  { pattern: /\/home\/[^/]+\//, description: "Unix home path", severity: "Error" },
  { pattern: /\/Users\/[^/]+\//, description: "macOS home path", severity: "Error" },
];

// Patterns that indicate repo-specific content (info only)
const REPO_SPECIFIC_PATTERNS: PathPattern[] = [
  { pattern: /NitroUMDP(?![/\\]|ProductUsage)/, description: "NitroUMDP reference", severity: "Info" },
  { pattern: /o365exchange\.visualstudio\.com/, description: "Azure DevOps URL", severity: "Info" },
];

// Files to exclude from path checking
const EXCLUDED_FILES = ["anti-patterns.md", "frontmatter-reference.md", "templates.md", "validate-skill.ps1", "validate-skill.ts"];

// Line patterns to skip (documentation examples)
const EXCLUDE_LINE_PATTERNS = [/^\s*\|/, /❌/, /Example:/, /\$Pattern\s*=/, /^```/, /^\s*#.*example/i, /Example output/i];

// Command patterns for cross-file consistency
const COMMAND_PATTERNS = [
  /yarn\s+(package|build|always-on)/,
  /npx\s+cross-env/,
  /npx\s+tsx/,
];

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

function getSkillFrontmatter(content: string): Record<string, string> | null {
  const match = content.match(/^---\r?\n([\s\S]+?)\r?\n---/);
  if (!match) return null;

  const result: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    // Handle root-level fields
    const rootMatch = line.match(/^(\w+):\s*(.+)$/);
    if (rootMatch) {
      result[rootMatch[1]] = rootMatch[2].replace(/^["']|["']$/g, "").trim();
    }
    // Handle nested fields under metadata:
    const nestedMatch = line.match(/^\s+(\w+):\s*(.+)$/);
    if (nestedMatch) {
      result[nestedMatch[1]] = nestedMatch[2].replace(/^["']|["']$/g, "").trim();
    }
  }
  return result;
}

function testPathPatterns(filePath: string, content: string, patterns: PathPattern[]): Issue[] {
  const issues: Issue[] = [];
  const lines = content.split(/\r?\n/);
  let inCodeBlock = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const lineNum = i + 1;

    // Track code block state
    if (line.match(/^```/)) {
      inCodeBlock = !inCodeBlock;
    }

    // Skip lines inside code blocks (examples, not real paths)
    if (inCodeBlock) continue;

    // Skip excluded line patterns
    if (EXCLUDE_LINE_PATTERNS.some((p) => p.test(line))) continue;

    for (const p of patterns) {
      if (p.pattern.test(line)) {
        issues.push({
          file: filePath,
          line: lineNum,
          description: p.description,
          severity: p.severity,
          content: line.trim().substring(0, 80),
        });
      }
    }
  }

  return issues;
}

function writeIssue(issue: Issue, base: string): void {
  const colors: Record<string, string> = {
    Error: "\x1b[31m",
    Warning: "\x1b[33m",
    Info: "\x1b[36m",
  };
  const reset = "\x1b[0m";
  const gray = "\x1b[90m";

  const rel = base ? relative(base, issue.file) : issue.file;
  const ln = issue.line > 0 ? `:${issue.line}` : "";

  console.log(`${colors[issue.severity]}[${issue.severity}]${reset} ${rel}${ln} ${gray}- ${issue.description}${reset}`);
  if (issue.content) {
    console.log(`${gray}    ${issue.content}${reset}`);
  }
}

function getAllFiles(dir: string, extensions: string[]): string[] {
  const files: string[] = [];

  function walk(currentDir: string) {
    if (!existsSync(currentDir)) return;
    const entries = readdirSync(currentDir);
    for (const entry of entries) {
      const fullPath = join(currentDir, entry);
      try {
        const stat = statSync(fullPath);
        if (stat.isDirectory()) {
          walk(fullPath);
        } else if (stat.isFile()) {
          const ext = entry.substring(entry.lastIndexOf("."));
          if (extensions.includes(ext) && !EXCLUDED_FILES.includes(entry)) {
            files.push(fullPath);
          }
        }
      } catch {
        // Skip inaccessible files
      }
    }
  }

  walk(dir);
  return files;
}

function testCrossFileConsistency(skillDir: string): Issue[] {
  const issues: Issue[] = [];
  const mdFiles = getAllFiles(skillDir, [".md"]);

  // Check 1: Orphaned markdown links in SKILL.md
  const skillMdPath = join(skillDir, "SKILL.md");
  if (existsSync(skillMdPath)) {
    const content = readFileSync(skillMdPath, "utf-8");
    const linkMatches = content.matchAll(/\]\(([^)]+\.md(?:#[^)]*)?)\)/g);
    for (const match of linkMatches) {
      let linkPath = match[1].replace(/#.*$/, ""); // Remove anchor
      if (!/^https?:\/\//.test(linkPath)) {
        const fullPath = join(skillDir, linkPath);
        if (!existsSync(fullPath)) {
          issues.push({
            file: skillMdPath,
            line: 0,
            description: `Orphaned link: ${linkPath}`,
            severity: "Warning",
            content: "File does not exist",
          });
        }
      }
    }
  }

  // Check 2: Duplicate step numbers in TODO-template.md
  const todoPath = join(skillDir, "templates", "TODO-template.md");
  if (existsSync(todoPath)) {
    const todoContent = readFileSync(todoPath, "utf-8").split(/\r?\n/);
    const stepNumbers: Record<string, number> = {};

    for (let i = 0; i < todoContent.length; i++) {
      const line = todoContent[i];
      const lineNum = i + 1;
      const stepMatch = line.match(/\*\*(\d+\.\d+)\*\*/);
      if (stepMatch) {
        const step = stepMatch[1];
        if (stepNumbers[step]) {
          issues.push({
            file: todoPath,
            line: lineNum,
            description: `Duplicate step number: ${step}`,
            severity: "Warning",
            content: `Also appears on line ${stepNumbers[step]}`,
          });
        } else {
          stepNumbers[step] = lineNum;
        }
      }
    }
  }

  // Check 3: Inconsistent commands across files
  const commandsByFile: Record<string, string[]> = {};
  for (const file of mdFiles) {
    try {
      const fc = readFileSync(file, "utf-8");
      for (const pattern of COMMAND_PATTERNS) {
        const matches = fc.matchAll(new RegExp(pattern, "g"));
        for (const m of matches) {
          const cmd = m[0];
          if (!commandsByFile[cmd]) {
            commandsByFile[cmd] = [];
          }
          if (!commandsByFile[cmd].includes(basename(file))) {
            commandsByFile[cmd].push(basename(file));
          }
        }
      }
    } catch {
      // Skip unreadable files
    }
  }

  for (const [cmd, files] of Object.entries(commandsByFile)) {
    if (files.length > 2) {
      issues.push({
        file: skillDir,
        line: 0,
        description: `Command '${cmd}' in ${files.length} files`,
        severity: "Info",
        content: files.join(", "),
      });
    }
  }

  return issues;
}

function testSingleSkill(
  skillDir: string,
  base: string,
  options: { checkPaths: boolean; checkCrossFile: boolean }
): Issue[] {
  const skillName = basename(skillDir);
  const skillMdPath = join(skillDir, "SKILL.md");
  const issues: Issue[] = [];

  console.log(`\n📋 Validating: \x1b[36m${skillName}\x1b[0m`);
  console.log("\x1b[90m" + "─".repeat(50) + "\x1b[0m");

  if (!existsSync(skillMdPath)) {
    issues.push({
      file: skillMdPath,
      line: 0,
      description: "Missing SKILL.md",
      severity: "Error",
    });
    return issues;
  }

  const content = readFileSync(skillMdPath, "utf-8");
  const fm = getSkillFrontmatter(content);

  if (!fm) {
    issues.push({
      file: skillMdPath,
      line: 1,
      description: "Missing frontmatter",
      severity: "Error",
    });
  } else {
    if (!fm.name) {
      issues.push({
        file: skillMdPath,
        line: 1,
        description: "Missing: name",
        severity: "Error",
        content: `Add: name: ${skillName}`,
      });
    } else if (fm.name !== skillName) {
      issues.push({
        file: skillMdPath,
        line: 1,
        description: `Name mismatch: ${fm.name} != ${skillName}`,
        severity: "Error",
      });
    }

    if (!fm.description) {
      issues.push({
        file: skillMdPath,
        line: 1,
        description: "Missing: description",
        severity: "Error",
      });
    } else if (fm.description.length < 50) {
      issues.push({
        file: skillMdPath,
        line: 1,
        description: "Description too short",
        severity: "Warning",
      });
    }

    if (!fm.version) {
      issues.push({
        file: skillMdPath,
        line: 1,
        description: "Missing: version",
        severity: "Warning",
        content: 'Add: version: "1.0.0"',
      });
    } else if (!/^\d+\.\d+\.\d+$/.test(fm.version)) {
      issues.push({
        file: skillMdPath,
        line: 1,
        description: "Version not semver",
        severity: "Warning",
        content: fm.version,
      });
    }
  }

  // Path checking
  if (options.checkPaths) {
    const checkExtensions = [".md", ".ps1", ".py", ".ts", ".js", ".json", ".yaml", ".yml"];
    const files = getAllFiles(skillDir, checkExtensions);
    for (const file of files) {
      try {
        const fc = readFileSync(file, "utf-8");
        issues.push(...testPathPatterns(file, fc, ABSOLUTE_PATH_PATTERNS));
        issues.push(...testPathPatterns(file, fc, REPO_SPECIFIC_PATTERNS));
      } catch {
        // Skip unreadable files
      }
    }
  }

  // Cross-file consistency checks
  if (options.checkCrossFile) {
    issues.push(...testCrossFileConsistency(skillDir));
  }

  // Output issues
  for (const issue of issues) {
    writeIssue(issue, base);
  }

  if (issues.length === 0) {
    console.log("\x1b[32m✅ No issues\x1b[0m");
  }

  return issues;
}

export async function cmdValidateSkill(options: ValidateSkillOptions): Promise<void> {
  const { path, all, strict = false, checkPaths = true, checkCrossFile = true } = options;

  const repoRoot = findRepoRoot();
  const skillsDir = join(repoRoot, ".github", "skills");

  let skillsToValidate: string[] = [];

  if (all) {
    if (existsSync(skillsDir)) {
      skillsToValidate = readdirSync(skillsDir)
        .map((name) => join(skillsDir, name))
        .filter((p) => {
          try {
            return statSync(p).isDirectory();
          } catch {
            return false;
          }
        });
    }
  } else if (path) {
    if (existsSync(path) && statSync(path).isDirectory()) {
      skillsToValidate = [path];
    } else if (path.endsWith("SKILL.md") && existsSync(path)) {
      skillsToValidate = [dirname(path)];
    } else {
      const tryPath = join(skillsDir, path);
      if (existsSync(tryPath)) {
        skillsToValidate = [tryPath];
      } else {
        console.error(`Invalid path: ${path}`);
        process.exit(1);
      }
    }
  } else {
    console.log("\x1b[33mUsage: validate-skill --path <skill> | --all [--strict]\x1b[0m");
    return;
  }

  let totalErrors = 0;
  let totalWarnings = 0;
  let totalInfo = 0;

  for (const skill of skillsToValidate) {
    const issues = testSingleSkill(skill, repoRoot, { checkPaths, checkCrossFile });
    for (const issue of issues) {
      switch (issue.severity) {
        case "Error":
          totalErrors++;
          break;
        case "Warning":
          totalWarnings++;
          break;
        case "Info":
          totalInfo++;
          break;
      }
    }
  }

  console.log("\n" + "\x1b[90m" + "═".repeat(50) + "\x1b[0m");
  console.log("📊 Summary");
  console.log(`   Errors:   ${totalErrors > 0 ? "\x1b[31m" : "\x1b[32m"}${totalErrors}\x1b[0m`);
  console.log(`   Warnings: ${totalWarnings > 0 ? "\x1b[33m" : "\x1b[32m"}${totalWarnings}\x1b[0m`);
  console.log(`   Info:     \x1b[36m${totalInfo}\x1b[0m`);

  if (totalErrors > 0) {
    console.log("\n\x1b[31m❌ FAILED\x1b[0m");
    process.exit(1);
  } else if (strict && totalWarnings > 0) {
    console.log("\n\x1b[33m⚠️ FAILED (strict)\x1b[0m");
    process.exit(1);
  } else {
    console.log("\n\x1b[32m✅ PASSED\x1b[0m");
  }
}
