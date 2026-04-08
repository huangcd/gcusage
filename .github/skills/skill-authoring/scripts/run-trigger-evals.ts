/**
 * Trigger Accuracy Eval Runner
 * 
 * Uses `claude -p` to simulate skill triggering for each test query.
 * Compares LLM's skill selection against expected should-trigger / should-not-trigger.
 * 
 * Run: npx -y bun .github/skills/skill-authoring/scripts/run-trigger-evals.ts [--skill-name <name>] [--runs <N>]
 */

import { readFileSync, readdirSync, existsSync, writeFileSync } from "fs";
import { join } from "path";
import { execSync } from "child_process";

// ── Types ──

interface TriggerEval {
  skill_name: string;
  should_trigger: string[];
  should_not_trigger: string[];
}

interface EvalFile {
  version: string;
  description: string;
  evals: TriggerEval[];
}

interface QueryResult {
  query: string;
  expected_trigger: boolean;
  actual_skill: string | null;
  passed: boolean;
  raw_response: string;
}

interface SkillResult {
  skill_name: string;
  should_trigger_results: QueryResult[];
  should_not_trigger_results: QueryResult[];
  trigger_hit_rate: number;
  rejection_rate: number;
  overall_pass_rate: number;
}

// ── Helpers ──

function collectSkillDescriptions(skillsRoot: string): Map<string, string> {
  const skills = new Map<string, string>();
  const dirs = readdirSync(skillsRoot).filter(d => {
    const full = join(skillsRoot, d);
    return existsSync(join(full, "SKILL.md")) && d !== "telemetry";
  });

  for (const dir of dirs) {
    const content = readFileSync(join(skillsRoot, dir, "SKILL.md"), "utf-8");
    const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    if (!match) continue;

    const yaml = match[1];
    let name = "";
    let desc = "";

    // Extract name
    const nameMatch = yaml.match(/^name:\s*(.+)$/m);
    if (nameMatch) name = nameMatch[1].trim();

    // Extract description (multiline > takes priority over single-line)
    const descMultiMatch = yaml.match(/^description:\s*>\s*\r?\n((?:\s+.+\r?\n?)+)/m);
    const descSingleMatch = yaml.match(/^description:\s*["']?([^>\n|].+?)["']?\s*$/m);
    if (descMultiMatch) {
      desc = descMultiMatch[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean).join(" ");
    } else if (descSingleMatch) {
      desc = descSingleMatch[1].trim();
    }

    if (name && desc) skills.set(name, desc);
  }
  return skills;
}

function buildSkillList(skills: Map<string, string>): string {
  let list = "";
  for (const [name, desc] of skills) {
    list += `- **${name}**: ${desc}\n`;
  }
  return list;
}

function runClaudeQuery(userQuery: string, systemPrompt: string, maxRetries = 2): string {
  // Write query to temp file to avoid shell escaping issues
  const tmpFile = join(process.env.TEMP || "/tmp", `trigger-eval-query-${Date.now()}.txt`);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // Use pipe approach: echo query | claude -p --system-prompt ...
      writeFileSync(tmpFile, userQuery, "utf-8");
      const cmd = `type "${tmpFile}" | claude -p --model ${modelName} --max-turns 1 --no-session-persistence --tools "" --strict-mcp-config --system-prompt "${systemPrompt.replace(/"/g, '\\"')}"`;
      const result = execSync(cmd, {
        encoding: "utf-8",
        timeout: 45000,
        stdio: ["pipe", "pipe", "pipe"],
        shell: "cmd.exe",
      });
      try { require("fs").unlinkSync(tmpFile); } catch {}
      return result.trim();
    } catch (e: any) {
      if (attempt === maxRetries) {
        try { require("fs").unlinkSync(tmpFile); } catch {}
        return `ERROR: ${e.message?.substring(0, 200) || "Unknown error"}`;
      }
      execSync("ping -n 3 127.0.0.1 > NUL", { stdio: "ignore" });
    }
  }
  return "ERROR: All retries failed";
}

function extractSkillName(response: string, allSkillNames: string[]): string | null {
  const lower = response.toLowerCase();
  // Find which skill names appear in the response
  const found: string[] = [];
  for (const name of allSkillNames) {
    if (lower.includes(name.toLowerCase())) {
      found.push(name);
    }
  }
  // Return the most specific match (longest name) or null
  if (found.length === 0) return null;
  return found.sort((a, b) => b.length - a.length)[0];
}

// ── Main ──

const args = process.argv.slice(2);
const skillFilter = args.includes("--skill-name") ? args[args.indexOf("--skill-name") + 1] : null;
const runsPerQuery = args.includes("--runs") ? parseInt(args[args.indexOf("--runs") + 1]) : 1;
const modelName = args.includes("--model") ? args[args.indexOf("--model") + 1] : "haiku";

const repoRoot = process.cwd();
const skillsRoot = join(repoRoot, ".github", "skills");
const evalsPath = join(skillsRoot, "skill-authoring", "evals", "trigger-evals.json");

if (!existsSync(evalsPath)) {
  console.error("❌ trigger-evals.json not found");
  process.exit(1);
}

const evalFile: EvalFile = JSON.parse(readFileSync(evalsPath, "utf-8"));
const allSkills = collectSkillDescriptions(skillsRoot);
const skillList = buildSkillList(allSkills);
const allSkillNames = Array.from(allSkills.keys());

console.log("╔══════════════════════════════════════════════╗");
console.log("║      Trigger Accuracy Eval Runner            ║");
console.log("╚══════════════════════════════════════════════╝");
console.log(`Skills loaded: ${allSkills.size}`);
console.log(`Eval cases: ${evalFile.evals.length}`);
console.log(`Runs per query: ${runsPerQuery}`);
console.log(`Model: ${modelName}`);
console.log("");

// Truncate descriptions to 200 chars to keep system prompt manageable
// Full descriptions dilute matching accuracy when 21+ skills are listed
const MAX_DESC_LEN = 200;
const systemPrompt = `You are an AI assistant with access to the following skills. Given a user query, respond with ONLY the skill name that best matches, or NONE if no skill matches. Do not explain. Reply with EXACTLY one skill name or NONE. Choose the MOST specific skill that matches the user intent. Available skills: ${Array.from(allSkills.entries()).map(([n, d]) => `${n}: ${d.substring(0, MAX_DESC_LEN)}`).join(" | ")}`;

const evalsToRun = evalFile.evals.filter(e => !skillFilter || e.skill_name === skillFilter);

if (evalsToRun.length === 0) {
  console.error(skillFilter ? `❌ No evals found for skill '${skillFilter}'` : "❌ No evals to run");
  process.exit(1);
}

const allResults: SkillResult[] = [];
let totalQueries = 0;
let totalPassed = 0;

for (const evalCase of evalsToRun) {
  console.log(`━━━ Testing: ${evalCase.skill_name} ━━━`);

  const shouldTriggerResults: QueryResult[] = [];
  const shouldNotTriggerResults: QueryResult[] = [];

  // Test should-trigger queries
  for (const query of evalCase.should_trigger) {
    process.stdout.write(`  ✓ should-trigger: "${query.substring(0, 50)}..." `);

    let passes = 0;
    let lastResponse = "";
    let lastActual: string | null = null;

    for (let r = 0; r < runsPerQuery; r++) {
      const response = runClaudeQuery(query, systemPrompt);
      lastResponse = response;
      const actual = extractSkillName(response, allSkillNames);
      lastActual = actual;
      if (actual === evalCase.skill_name) passes++;
    }

    const passed = passes >= Math.ceil(runsPerQuery / 2); // majority wins
    shouldTriggerResults.push({
      query,
      expected_trigger: true,
      actual_skill: lastActual,
      passed,
      raw_response: lastResponse.substring(0, 200),
    });

    totalQueries++;
    if (passed) totalPassed++;
    console.log(passed ? "✅" : `❌ (got: ${lastActual || "NONE"})`);
  }

  // Test should-not-trigger queries
  for (const query of evalCase.should_not_trigger) {
    process.stdout.write(`  ✗ should-NOT-trigger: "${query.substring(0, 50)}..." `);

    let passes = 0;
    let lastResponse = "";
    let lastActual: string | null = null;

    for (let r = 0; r < runsPerQuery; r++) {
      const response = runClaudeQuery(query, systemPrompt);
      lastResponse = response;
      const actual = extractSkillName(response, allSkillNames);
      lastActual = actual;
      // Pass = did NOT select this skill
      if (actual !== evalCase.skill_name) passes++;
    }

    const passed = passes >= Math.ceil(runsPerQuery / 2);
    shouldNotTriggerResults.push({
      query,
      expected_trigger: false,
      actual_skill: lastActual,
      passed,
      raw_response: lastResponse.substring(0, 200),
    });

    totalQueries++;
    if (passed) totalPassed++;
    console.log(passed ? "✅" : `❌ (incorrectly triggered!)`);
  }

  const triggerHits = shouldTriggerResults.filter(r => r.passed).length;
  const rejections = shouldNotTriggerResults.filter(r => r.passed).length;
  const triggerHitRate = shouldTriggerResults.length > 0 ? triggerHits / shouldTriggerResults.length : 0;
  const rejectionRate = shouldNotTriggerResults.length > 0 ? rejections / shouldNotTriggerResults.length : 0;
  const totalTests = shouldTriggerResults.length + shouldNotTriggerResults.length;
  const totalPass = triggerHits + rejections;

  const result: SkillResult = {
    skill_name: evalCase.skill_name,
    should_trigger_results: shouldTriggerResults,
    should_not_trigger_results: shouldNotTriggerResults,
    trigger_hit_rate: triggerHitRate,
    rejection_rate: rejectionRate,
    overall_pass_rate: totalPass / totalTests,
  };
  allResults.push(result);

  const hitPct = (triggerHitRate * 100).toFixed(0);
  const rejPct = (rejectionRate * 100).toFixed(0);
  const hitStatus = triggerHitRate >= 0.8 ? "✅" : triggerHitRate >= 0.6 ? "⚠️" : "❌";
  const rejStatus = rejectionRate >= 0.9 ? "✅" : rejectionRate >= 0.7 ? "⚠️" : "❌";
  console.log(`  → Hit rate: ${hitStatus} ${hitPct}% | Rejection rate: ${rejStatus} ${rejPct}%\n`);
}

// ── Summary ──

console.log("═══════════════════════════════════════════════");
console.log("📊 TRIGGER EVAL SUMMARY");
console.log("═══════════════════════════════════════════════");
console.log("");
console.log("| Skill | Hit Rate | Rejection Rate | Overall |");
console.log("|-------|----------|----------------|---------|");

for (const r of allResults) {
  const hit = (r.trigger_hit_rate * 100).toFixed(0) + "%";
  const rej = (r.rejection_rate * 100).toFixed(0) + "%";
  const overall = (r.overall_pass_rate * 100).toFixed(0) + "%";
  const status = r.overall_pass_rate >= 0.85 ? "✅" : r.overall_pass_rate >= 0.7 ? "⚠️" : "❌";
  console.log(`| ${status} ${r.skill_name} | ${hit} | ${rej} | ${overall} |`);
}

console.log("");
console.log(`Total: ${totalPassed}/${totalQueries} passed (${(totalPassed/totalQueries*100).toFixed(1)}%)`);

// Save results
const outputPath = join(skillsRoot, "skill-authoring", "evals", "trigger-eval-results.json");
const report = {
  timestamp: new Date().toISOString(),
  total_queries: totalQueries,
  total_passed: totalPassed,
  pass_rate: totalPassed / totalQueries,
  runs_per_query: runsPerQuery,
  results: allResults,
};
writeFileSync(outputPath, JSON.stringify(report, null, 2));
console.log(`\nResults saved to: ${outputPath}`);

process.exit(totalPassed / totalQueries >= 0.8 ? 0 : 1);
