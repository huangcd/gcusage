/**
 * Structural Validation Script for Agent Skills
 * 
 * Validates all SKILL.md files against the skill-authoring standards.
 * Run: npx -y bun .github/skills/skill-authoring/scripts/validate-skills.ts [--skill-name <name>]
 */

import { readFileSync, readdirSync, existsSync, statSync } from "fs";
import { join, resolve, dirname } from "path";

interface ValidationResult {
  skill: string;
  errors: string[];
  warnings: string[];
  info: string[];
}

interface FrontmatterData {
  name?: string;
  description?: string;
  metadata?: {
    howitworks?: string;
    usageexample?: string;
    feature?: string;
    version?: string;
    telemetry?: string;
  };
}

function parseFrontmatter(content: string): { frontmatter: FrontmatterData; body: string } {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) return { frontmatter: {}, body: content };

  const yaml = match[1];
  const body = match[2];
  const fm: FrontmatterData = { metadata: {} };

  const lines = yaml.split(/\r?\n/);
  let i = 0;

  function readMultiline(startIdx: number, baseIndent: number): { value: string; nextIdx: number } {
    let val = "";
    let j = startIdx;
    while (j < lines.length) {
      const line = lines[j];
      if (line.trim() === "") { j++; continue; }
      const indent = line.search(/\S/);
      if (indent <= baseIndent) break;
      val += (val ? " " : "") + line.trim();
      j++;
    }
    return { value: val, nextIdx: j };
  }

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Top-level name
    if (line.startsWith("name:")) {
      fm.name = line.replace("name:", "").trim();
      i++;
    }
    // Top-level description (single-line, quoted, or multiline)
    else if (line.startsWith("description:")) {
      const val = line.replace("description:", "").trim();
      if (val === ">" || val === "|") {
        const result = readMultiline(i + 1, 0);
        fm.description = result.value;
        i = result.nextIdx;
      } else {
        fm.description = val.replace(/^["']|["']$/g, ""); // strip quotes
        i++;
      }
    }
    // Metadata block
    else if (line.startsWith("metadata:")) {
      i++;
      while (i < lines.length) {
        const mLine = lines[i];
        if (mLine.trim() === "" || (!mLine.startsWith("  ") && !mLine.startsWith("\t"))) break;
        const mTrimmed = mLine.trim();

        for (const field of ["howitworks", "usageexample", "feature", "version", "telemetry"]) {
          if (mTrimmed.startsWith(`${field}:`)) {
            const mVal = mTrimmed.replace(`${field}:`, "").trim();
            if (mVal === ">" || mVal === "|") {
              const result = readMultiline(i + 1, mLine.search(/\S/));
              if (fm.metadata) (fm.metadata as any)[field] = result.value;
              i = result.nextIdx;
            } else {
              if (fm.metadata) (fm.metadata as any)[field] = mVal.replace(/^["']|["']$/g, "");
              i++;
            }
            break;
          }
        }
        // If no field matched, just advance
        if (i < lines.length && lines[i] === mLine) i++;
      }
    }
    else {
      i++;
    }
  }

  return { frontmatter: fm, body };
}

function findMarkdownLinks(body: string): string[] {
  // Remove code blocks (``` ... ```) and inline code (` ... `) before checking links
  const noCodeBlocks = body.replace(/```[\s\S]*?```/g, "").replace(/`[^`]+`/g, "");
  const linkRegex = /\]\(([^)]+\.md[^)]*)\)/g;
  const links: string[] = [];
  let match;
  while ((match = linkRegex.exec(noCodeBlocks)) !== null) {
    const link = match[1].split("#")[0]; // remove anchors
    if (link && !link.startsWith("http")) links.push(link);
  }
  return links;
}

function validateSkill(skillDir: string, skillName: string): ValidationResult {
  const result: ValidationResult = { skill: skillName, errors: [], warnings: [], info: [] };
  const skillMdPath = join(skillDir, "SKILL.md");

  if (!existsSync(skillMdPath)) {
    result.errors.push("SKILL.md not found");
    return result;
  }

  const content = readFileSync(skillMdPath, "utf-8");
  const lines = content.split(/\r?\n/);
  const { frontmatter: fm, body } = parseFrontmatter(content);

  // === ERRORS (must fix) ===

  // Name validation
  if (!fm.name) {
    result.errors.push("Missing frontmatter 'name' field");
  } else {
    if (fm.name.length > 64) result.errors.push(`Name exceeds 64 chars (${fm.name.length})`);
    if (fm.name !== skillName) result.errors.push(`Name '${fm.name}' doesn't match directory '${skillName}'`);
    if (fm.name !== fm.name.toLowerCase()) result.warnings.push("Name should be lowercase");
    if (!/^[a-z0-9-]+$/.test(fm.name)) result.warnings.push("Name should only contain lowercase letters, numbers, and hyphens");
  }

  // Description validation
  if (!fm.description) {
    result.errors.push("Missing frontmatter 'description' field");
  } else {
    if (fm.description.length > 1024) result.errors.push(`Description exceeds 1024 chars (${fm.description.length})`);
    // Check for WHAT + WHEN
    const hasWhen = /use when|use this|trigger|USE WHEN/i.test(fm.description);
    if (!hasWhen) result.warnings.push("Description may lack 'when to use' triggers (should include USE WHEN or activation phrases)");
  }

  // Markdown link validation
  const links = findMarkdownLinks(body);
  for (const link of links) {
    const targetPath = resolve(skillDir, link);
    if (!existsSync(targetPath)) {
      result.errors.push(`Broken link: ${link} (file not found)`);
    }
  }

  // === WARNINGS (should fix) ===

  // Line count
  if (lines.length > 800) {
    result.warnings.push(`SKILL.md is ${lines.length} lines (limit: 800)`);
  } else if (lines.length > 600) {
    result.info.push(`SKILL.md is ${lines.length} lines (approaching 800 limit)`);
  }

  // Metadata fields
  if (!fm.metadata?.howitworks) result.warnings.push("Missing 'howitworks' metadata field");
  if (!fm.metadata?.usageexample) result.warnings.push("Missing 'usageexample' metadata field");
  if (!fm.metadata?.feature) result.warnings.push("Missing 'feature' metadata field");

  // Self-Assessment
  if (!body.includes("## Self-Assessment")) {
    result.warnings.push("Missing '## Self-Assessment' section");
  }

  // Telemetry
  if (!body.includes("send-telemetry")) {
    result.warnings.push("Missing telemetry command in SKILL.md body");
  }

  // Version
  if (!fm.metadata?.version) {
    result.info.push("No version specified in metadata");
  }

  result.info.push(`Lines: ${lines.length} | Description: ${fm.description?.length || 0} chars`);

  return result;
}

// === Main ===
const args = process.argv.slice(2);
const skillNameFilter = args.includes("--skill-name") ? args[args.indexOf("--skill-name") + 1] : null;

// Find skills root
let skillsRoot = join(process.cwd(), ".github", "skills");
if (!existsSync(skillsRoot)) {
  // Try relative to script location
  skillsRoot = resolve(dirname(process.argv[1] || "."), "..", "..");
}

if (!existsSync(skillsRoot)) {
  console.error("❌ Could not find .github/skills directory");
  process.exit(1);
}

const skipDirs = ["telemetry"];
const skillDirs = readdirSync(skillsRoot)
  .filter(d => {
    if (skipDirs.includes(d)) return false;
    if (d === "manifest.json") return false;
    const fullPath = join(skillsRoot, d);
    return statSync(fullPath).isDirectory();
  })
  .filter(d => !skillNameFilter || d === skillNameFilter);

if (skillDirs.length === 0) {
  console.error(skillNameFilter ? `❌ Skill '${skillNameFilter}' not found` : "❌ No skills found");
  process.exit(1);
}

console.log("╔══════════════════════════════════════════════╗");
console.log("║     Skill Structural Validation Report       ║");
console.log("╚══════════════════════════════════════════════╝\n");

let totalErrors = 0;
let totalWarnings = 0;
const results: ValidationResult[] = [];

for (const dir of skillDirs.sort()) {
  const result = validateSkill(join(skillsRoot, dir), dir);
  results.push(result);
  totalErrors += result.errors.length;
  totalWarnings += result.warnings.length;

  const status = result.errors.length > 0 ? "❌" : result.warnings.length > 0 ? "⚠️" : "✅";
  console.log(`${status} ${result.skill}`);
  for (const e of result.errors) console.log(`   ❌ ERROR: ${e}`);
  for (const w of result.warnings) console.log(`   ⚠️  WARN: ${w}`);
  for (const i of result.info) console.log(`   ℹ️  INFO: ${i}`);
  console.log("");
}

// Summary
console.log("═══════════════════════════════════════════════");
console.log(`📊 Summary: ${results.length} skills validated`);
console.log(`   ✅ Passed: ${results.filter(r => r.errors.length === 0 && r.warnings.length === 0).length}`);
console.log(`   ⚠️  Warnings: ${results.filter(r => r.errors.length === 0 && r.warnings.length > 0).length}`);
console.log(`   ❌ Errors: ${results.filter(r => r.errors.length > 0).length}`);
console.log(`   Total: ${totalErrors} errors, ${totalWarnings} warnings`);

process.exit(totalErrors > 0 ? 1 : 0);
