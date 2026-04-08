# Skill Evaluation Guide

How to systematically evaluate skill quality, trigger accuracy, and output reliability.

## Overview

Skill evaluation has three layers:

| Layer | What It Tests | When to Use |
|-------|--------------|-------------|
| **Structural Validation** | SKILL.md format, frontmatter, links, line count | Every PR, automated |
| **Trigger Accuracy** | Does the skill activate for the right prompts? | After description changes |
| **Output Quality** | Does the skill produce correct results? | After logic/instruction changes |

## 1. Structural Validation

Automated checks that every skill must pass.

### Required Checks

| Check | Rule | Severity |
|-------|------|----------|
| Frontmatter `name` | Must exist, 1-64 chars, match directory name | ❌ Fail |
| Frontmatter `description` | Must exist, 1-1024 chars | ❌ Fail |
| Description quality | Must contain WHAT + WHEN (not just WHAT) | ⚠️ Warn |
| `howitworks` | Must exist, 1-2048 chars | ⚠️ Warn |
| `usageexample` | Must exist, 1-1024 chars | ⚠️ Warn |
| `feature` | Must exist, 1-512 chars | ⚠️ Warn |
| Line count | SKILL.md ≤ 800 lines | ⚠️ Warn |
| Markdown links | All `](xxx.md)` targets must exist | ❌ Fail |
| Self-Assessment section | Must have `## Self-Assessment` | ⚠️ Warn |
| Telemetry section | Must have telemetry command | ⚠️ Warn |

### Running Structural Validation

```bash
# Validate all skills
npx -y bun .github/skills/skill-authoring/scripts/validate-skills.ts

# Validate a specific skill
npx -y bun .github/skills/skill-authoring/scripts/validate-skills.ts --skill-name my-skill
```

## 2. Trigger Accuracy Testing

Tests whether the skill's description causes correct activation.

### Concept

For each skill, create two sets of test queries:

- **Should-trigger** (8-10): Prompts where this skill SHOULD activate
- **Should-not-trigger** (8-10): Near-miss prompts where it should NOT activate

### Writing Good Test Queries

**Should-trigger queries** must be:
- Realistic — what a real user would actually type
- Diverse — different phrasings, casual/formal, with typos or abbreviations
- Include edge cases — uncommon use cases, indirect requests

**Should-not-trigger queries** must be:
- **Near-misses** — share keywords but need a different skill or no skill
- NOT obviously irrelevant (that's too easy and tests nothing)
- Include adjacent domains where keyword overlap causes confusion

### Example: `nitro-test` skill

```json
{
  "skill_name": "nitro-test",
  "should_trigger": [
    "test my BizChat pipeline",
    "run E2E test for OutlookDAB",
    "deploy test ADF for TeamsCopilot",
    "I need to create a scaffolding test",
    "help me troubleshoot this test failure in NitroUMDP",
    "ADF quota is full, can you clean up test ADFs?",
    "test the changes in my PR before merging",
    "deploy and run the pipeline in test environment"
  ],
  "should_not_trigger": [
    "what's the BizChat daily active user count?",
    "create a new DA pipeline for Teams telemetry",
    "trace metric dependencies for CopilotAgents",
    "help me onboard a new data source",
    "fix the production pipeline failure in ADF",
    "update the dimension CSV for DeploymentRing",
    "write a unit test for my TypeScript function",
    "review my PR for code quality issues"
  ]
}
```

### Eval File Format

Store in `.github/skills/skill-authoring/evals/trigger-evals.json`:

```json
{
  "version": "1.0",
  "description": "Trigger accuracy evals for all skills",
  "evals": [
    {
      "skill_name": "skill-name",
      "should_trigger": ["query1", "query2"],
      "should_not_trigger": ["query3", "query4"]
    }
  ]
}
```

### Interpreting Results

| Metric | Good | Needs Work |
|--------|------|------------|
| Should-trigger hit rate | ≥ 80% | < 60% |
| Should-not-trigger rejection rate | ≥ 90% | < 70% |
| Cross-skill confusion | 0 conflicts | Any conflict |

When a skill undertriggers: make the description more "pushy" (see SKILL.md § Combating Undertriggering).
When a skill overtriggers: narrow the description, add exclusion phrases.

## 3. Output Quality Testing

Tests whether the skill produces correct, complete results.

### Structured Eval Cases

For each skill, define eval cases with prompts, expected outputs, and assertions:

```json
{
  "skill_name": "udm-dimension-creation",
  "eval_cases": [
    {
      "id": "create-simple-dimension",
      "prompt": "Create a new dimension called IDEAsTestMode with values: Test, Production, Staging",
      "expected_output": "CSV file with correct MurmurHash3 keys, TypeScript ScopeConnector, DefaultSNDConfigResources entry",
      "assertions": [
        { "text": "CSV contains 3 data rows plus header", "type": "structural" },
        { "text": "MurmurHash3 keys are computed correctly", "type": "functional" },
        { "text": "TypeScript file compiles without errors", "type": "functional" },
        { "text": "ScopeConnector references correct CSV path", "type": "consistency" }
      ]
    }
  ]
}
```

### Assertion Types

| Type | Description | How to Check |
|------|-------------|--------------|
| **structural** | Output has correct format/shape | File exists, row count, columns |
| **functional** | Output is logically correct | Values match expected, compiles, runs |
| **consistency** | Output is consistent across files | Cross-reference paths, names, IDs |
| **regression** | Output matches previous known-good | Diff against baseline |

### Baseline Comparison

Compare "with-skill" vs "without-skill" to prove the skill adds value:

1. Run the same prompt **with** the skill active → save outputs
2. Run the same prompt **without** the skill → save outputs
3. Compare quality, completeness, correctness, and time

If the without-skill run produces equally good results, the skill may not be adding value.

### Grading

After each eval run, grade assertions:

```json
{
  "eval_id": "create-simple-dimension",
  "results": [
    { "text": "CSV contains 3 data rows plus header", "passed": true, "evidence": "Found 4 lines (1 header + 3 data)" },
    { "text": "MurmurHash3 keys are computed correctly", "passed": true, "evidence": "Key for 'Test' = -5765625668...  matches expected" },
    { "text": "TypeScript file compiles without errors", "passed": false, "evidence": "Error TS2304: Cannot find name 'IDEAsTestMode'" }
  ],
  "pass_rate": 0.67,
  "notes": "TypeScript compilation fails due to missing import"
}
```

### Benchmark Aggregation

When running multiple eval cases across iterations, track:

| Metric | Iteration 1 | Iteration 2 | Delta |
|--------|-------------|-------------|-------|
| Pass rate | 67% | 92% | +25% |
| Avg tokens | 15,200 | 12,800 | -16% |
| Avg duration | 45s | 38s | -16% |

## 4. The Improvement Loop

```
┌─────────────────────────────────────────────┐
│  1. Run evals (structural + trigger + output) │
│  2. Collect results and user feedback         │
│  3. Identify failure patterns                 │
│  4. Improve skill (description, instructions) │
│  5. Re-run evals → compare with previous      │
│  6. Repeat until stable                       │
└─────────────────────────────────────────────┘
```

**Key principles:**
- Generalize from failures — don't overfit to specific test cases
- Keep the skill lean — remove instructions that aren't pulling their weight
- Explain the why — if you add a new rule, explain the reasoning
- Track improvements quantitatively — pass rates should trend upward

## 5. Cross-Skill Conflict Testing

When multiple skills share keywords, test for confusion:

1. Identify overlapping keyword pairs (e.g., "test" appears in both `nitro-test` and `data-validation`)
2. Create ambiguous prompts that could match either
3. Verify the correct skill activates (or both, if appropriate)

| Query | Expected Skill | Conflict Risk |
|-------|---------------|---------------|
| "validate my pipeline data" | data-validation | nitro-test (both mention "validate") |
| "test the dimension changes" | nitro-test | udm-dimension-creation (both mention "dimension") |

Resolution strategies:
- Add negative phrases to description: "Do NOT use for data validation tasks"
- Make trigger keywords more specific
- Add disambiguation instructions in the skill body
