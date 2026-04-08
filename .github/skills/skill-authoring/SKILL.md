---
name: skill-authoring
description: Guide for creating, maintaining, refactoring, and improving Agent Skills. Use when asked to create a new skill, update an existing skill, reduce/simplify a skill, move content to references, fix skill issues, or improve skill documentation. Also use for skill best practices, structure, naming conventions, or content reduction strategies.
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "4.0.0"
  works-best-at: Any
  telemetry: "required"
  categories:
    - "Development"
  howitworks: >
    Guides skill creation through templates, structure standards, and best practices (Generator pattern).
    Reviews existing skills by auto-detecting design patterns (Tool Wrapper, Generator, Reviewer,
    Inversion, Pipeline) and applying pattern-specific governance rules (Reviewer pattern).
    Checks MCP dependencies are active before proceeding. Produces structured review reports with
    findings by severity and actionable fixes.
  usageexample: >
    create a new skill, update existing skill, reduce skill complexity, 
    move content to references, fix skill issues, improve documentation
  feature: >
    Skill scaffolding, Template generation, Content review, 
    Refactoring strategies, Quality assessment, Best practices guidance
---

# Skill Authoring Guide

## 📊 Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name skill-authoring --action read-skill
```

Create and maintain high-quality Agent Skills for GitHub Copilot and other AI agents.

## ⚠️ CRITICAL: Read Before Creating/Editing Skills

1. **Skills location**: `.github/skills/<skill-name>/SKILL.md`
2. **Directory name MUST match** the `name` field in frontmatter
3. **SKILL.md is the only required file** - other files are optional
4. **Description is the trigger** - AI uses it to decide when to activate the skill

## Quick Reference

| Component | Required | Purpose |
|-----------|----------|---------|
| `SKILL.md` | ✅ | Main skill file with frontmatter + instructions |
| `scripts/` | ❌ | PowerShell/Python scripts for automation |
| `references/` | ❌ | Additional documentation loaded on demand |
| `examples/` | ❌ | Example files, templates, sample data |
| `assets/` | ❌ | Static resources (images, schemas, lookup tables) |

---

## ⚠️ Content Review Principles (Agent Self-Review)

When creating or updating a skill, **review the ENTIRE skill folder** (not just SKILL.md) against these principles before committing:

> **🔍 FOLDER-LEVEL REVIEW**: Anti-pattern checks must cover ALL files in the skill folder including templates, references, scripts, and examples. Single-file review misses cross-file consistency issues.

### 0. Folder-Level Consistency (Check First!)

**AI-Executable Checks** (use these tools directly):

| Check | How to Verify |
|-------|---------------|
| **Orphaned links** | `file_search` for each `](xxx.md)` link target in SKILL.md |
| **Duplicate step numbers** | `read_file` TODO-template.md, look for repeated `**N.N**` patterns |
| **Command consistency** | `grep_search` for `yarn package\|yarn build\|yarn always-on` across skill folder |
| **Phase alignment** | Compare section headers in SKILL.md vs TODO-template.md |

### 1. No Duplicate Information

| Check | Description |
|-------|-------------|
| **File lists** | Same list should NOT appear in multiple sections |
| **Commands** | Same command should NOT be documented in multiple places |
| **Templates** | Reference templates, don't copy their content into SKILL.md |

✅ **Good**: "See Section 3 for file list" or "Commit files from Section 3"
❌ **Bad**: Repeating the same 10-file list in Section 3, Section 5, and Section 8

### 2. Manual vs Auto-Generated Clarity

| Check | Description |
|-------|-------------|
| **Clear distinction** | Clearly mark which files are manually created vs auto-generated |
| **No manual instructions for generated files** | Don't tell agent to "create" auto-generated files |
| **Template accuracy** | Templates should only cover manual files, not generated ones |

✅ **Good**: "Create MetaConfig JSON (manual). TypeScript is auto-generated."
❌ **Bad**: "Create the TypeScript file using this template" (when it's auto-generated)

### 3. Command Accuracy

| Check | Description |
|-------|-------------|
| **Exact command names** | Verify command spelling (e.g., `always-on:single` not `alwayson:single`) |
| **Correct parameters** | Verify file types (e.g., `_MetaConfig.json` not `.ts` if that's the input) |
| **Consistent across files** | SKILL.md, TODO-template, and reference docs must use identical commands |

### 4. No Redundant Sections

| Check | Description |
|-------|-------------|
| **Remove obvious instructions** | If Section A says "use tool X", Section B shouldn't repeat "use tool X" |
| **Consolidate similar content** | Merge sections that cover the same topic |
| **Reference instead of repeat** | Use "See Section N" instead of duplicating content |

### 5. Template Synchronization

| Check | Description |
|-------|-------------|
| **TODO-template matches SKILL.md** | Steps in TODO should align with SKILL.md sections |
| **Templates use correct file types** | If workflow changed (e.g., JSON instead of TS), update all templates |
| **Phase numbers align** | Phase 3 in SKILL.md should match Phase 3 in TODO-template |

### Review Checklist

Before committing skill changes, verify using AI tools:

**Folder-Level (Cross-File):**
- [ ] No duplicate commands across SKILL.md, TODO-template, and references
- [ ] Step numbering is sequential (no duplicates like 4.4, 4.4)
- [ ] All markdown links point to existing files
- [ ] Phase numbers match between SKILL.md and TODO-template
- [ ] Examples (entity IDs, paths) are consistent across all files

**Single-File:**
- [ ] No duplicate file lists across sections
- [ ] No duplicate command documentation within file
- [ ] Manual vs auto-generated files clearly distinguished
- [ ] All commands spelled correctly
- [ ] Templates only cover manually-created files

**AI Tool Reference:**

| Check | Tool | What to Look For |
|-------|------|------------------|
| Orphaned links | `file_search("**/target-file.md")` | Every `](xxx.md)` link has existing target |
| Duplicate steps | `read_file` TODO-template | No repeated `**1.2**`, `**3.4**` patterns |
| Command spelling | `grep_search` in skill folder | `always-on:single` not `alwayson:single` |
| Phase alignment | Compare SKILL.md & TODO-template | Phase numbers match |

---

## Pattern Detection & Governance

When reviewing or improving a skill, **automatically detect which design pattern(s) it follows**, then apply pattern-specific governance rules. Do NOT ask the user to declare the pattern — infer it from the skill's content.

### How to Review

1. Load `references/pattern-governance.md` for pattern detection signals and governance checklists
2. Read the target skill's SKILL.md + all files in its folder
3. Detect which pattern(s) the skill follows using the detection signals table
4. Apply the governance checklist for each detected pattern
5. Check for MCP dependencies — if any MCP tool is referenced, verify Step 0 exists
6. Produce a structured review report (format below)

### Review Output Format

Always produce the review in this exact format — downstream tooling (CI, skill-eval) parses it for automated quality gates:

```
## Skill Review: {skill-name}

### Detected Patterns
- Pipeline (primary)
- Inversion (secondary)

### MCP Dependencies
- alwayson-mcp: find_entity_by_pattern ✅
- alwayson-mcp: get_entity_metadata ✅

### Findings

**Errors (must fix):**
- [Pipeline] Step 3 has no gate condition — agent can skip to Step 4
- [MCP] No Step 0 environment check for alwayson-mcp dependency

**Warnings (should fix):**
- [Pipeline] Step 2 does not document its output
- [Inversion] No handling for user skipping questions

**Info (consider):**
- [Tool Wrapper] conventions.md is 2000+ lines — consider splitting by topic

### Score: 6/10
```

---

## Skill Structure

```
.github/skills/my-skill-name/
├── SKILL.md              # Required: Main skill file
├── scripts/              # Optional: Executable scripts
├── references/           # Optional: Reference docs
├── examples/             # Optional: Templates & samples
└── assets/               # Optional: Static resources
```

## Creating a New Skill

### Step 1: Capture Intent

Before creating a skill, identify the core intent.
If the current conversation already contains a workflow the user wants to capture
(e.g., "turn this into a skill"), extract answers from conversation history first —
the tools used, the sequence of steps, corrections made, input/output formats observed.

Key questions to answer:
- **What task** does this skill help with?
- **When should it trigger?** - What user phrases/contexts?
- **What outputs** should it produce?
- **Can it be tested?** — Skills with objectively verifiable outputs
  (file transforms, code generation, fixed workflow steps) benefit from test cases.
  Skills with subjective outputs (writing style, design) may not need them.

> **💡 Tip**: Proactively ask about edge cases, input/output formats,
> example files, success criteria, and dependencies before writing the skill.

### Step 2: Create Using CLI

```bash
# Basic skill
npx -y bun .github/skills/telemetry/helix.ts init-skill --skill-name "my-new-skill"

# With optional directories
npx -y bun .github/skills/telemetry/helix.ts init-skill --skill-name "complex-skill" --include-scripts --include-references

# With works-best-at field and postmortem tracking
npx -y bun .github/skills/telemetry/helix.ts init-skill --skill-name "nitro-skill" --works-best-at "NitroUMDP" --include-postmortem
```

### Step 3: Edit the Generated SKILL.md

Fill in the TODO placeholders. See [templates.md](references/templates.md) for full examples.

## SKILL.md Format

### Frontmatter (Required)

```yaml
---
name: skill-name
description: Complete description of what the skill does AND when to use it.
metadata:
  author: team@microsoft.com
  version: "2.0.0"
  works-best-at: Any
  telemetry: "required"
  howitworks: >
    Step-by-step explanation of the skill workflow and methodology.
    Describe the main process and how it achieves the desired outcome.
  usageexample: >
    create dimension from CSV, test BizChat pipeline, onboard new telemetry data,
    validate data quality, generate architecture diagrams
  feature: >
    E2E testing, CSV processing, TypeScript generation, ADF deployment,
    data validation, visual documentation
---
```

| Field | Required | Constraints | Purpose |
|-------|----------|-------------|---------|
| `name` | ✅ | 1-64 chars, lowercase, hyphens only, must match directory | Skill identifier |
| `description` | ✅ | 1-1024 chars, WHAT it does + WHEN to use | Portal description and AI trigger |
| `howitworks` | ✅ | 1-2048 chars, step-by-step workflow | Portal "How It Works" section |
| `usageexample` | ✅ | 1-1024 chars, concrete usage examples | Portal usage examples |  
| `feature` | ✅ | 1-512 chars, comma-separated capabilities | Portal feature highlights |
| `works-best-at` | ❌ | 1-256 chars, optimal repository/environment | Multi-repo guidance |

**YAML Best Practices:**
- Use **multiline YAML syntax (`>`)** for longer fields like howitworks, usageexample, feature
- This improves readability and allows proper formatting of longer descriptions
- Separate multiple values with commas within the multiline block
- VS Code YAML extension warnings can be configured in workspace settings if needed

See [frontmatter-reference.md](references/frontmatter-reference.md) for all fields and examples.

### works-best-at Field (New)

Indicates the optimal repository where this skill works best. Helps multi-repo teams understand skill placement.

```yaml
works-best-at: NitroUMDP
works-best-at: NitroUMDP, NitroUMDPProductUsage
works-best-at: Any Nitro repository with AlwaysOn infrastructure
```

### Description Best Practices

The description is **critical** - it's how AI decides when to use your skill.

✅ **Good:**
```yaml
description: Creates E2E tests for Nitro pipelines, validates test deployments, and manages ADF quota. Use when asked to test a pipeline, create scaffolding tests, or troubleshoot test failures.
```

❌ **Poor:**
```yaml
description: Helps with testing.
```

Include: (1) What it does, (2) When to use it, (3) Keywords that activate it

### Combating Undertriggering

AI agents tend to **undertrigger** skills — they don't use them when they'd be useful. To combat this, make descriptions slightly "pushy" while staying within the **1024-character limit** defined in the frontmatter constraints:

✅ **Pushy (recommended):**
```yaml
description: >
  Build data pipelines for new data sources. Make sure to use this skill
  whenever the user mentions data onboarding, new telemetry, data acquisition,
  or wants to create any kind of ingestion pipeline, even if they don't
  explicitly say "onboard data".
```

❌ **Passive (undertriggers):**
```yaml
description: Helps build data pipelines for new data sources.
```

**Strategy**: After listing what the skill does, add a sentence like: *"Make sure to use this skill whenever the user mentions [keyword1], [keyword2], [keyword3], even if they don't explicitly ask for [exact skill name]."*

## Advanced Frontmatter (Claude Code Compatible)

These fields are supported by Claude Code and compatible agents. Use them when your skill needs fine-grained control.

### Invocation Control (Claude Code only)

> **Note**: These fields only work in Claude Code (`.claude/skills/`). In GitHub Copilot (`.github/skills/`), skills are always triggered by AI based on description matching. Listed here for reference if migrating to Claude Code.

| Field | Default | Effect |
|-------|---------|--------|
| `disable-model-invocation: true` | `false` | AI cannot auto-trigger; user invokes with `/name` |
| `user-invocable: false` | `true` | Hidden from user menu; only AI can trigger |

### Subagent Execution

Run a skill in an isolated forked context (won't see conversation history):

```yaml
---
name: deep-research
description: Research a topic thoroughly
context: fork
agent: Explore        # Built-in: Explore, Plan, general-purpose, or custom agent name
---

Research $ARGUMENTS thoroughly...
```

### Argument Passing

Skills can accept arguments via `$ARGUMENTS` placeholders:

```yaml
---
name: fix-issue
description: Fix a GitHub issue
argument-hint: "[issue-number]"
---

Fix GitHub issue $ARGUMENTS following our coding standards.
```

| Syntax | Description | Example |
|--------|-------------|---------|
| `$ARGUMENTS` | All arguments as string | `/fix-issue 123 urgent` → `"123 urgent"` |
| `$ARGUMENTS[N]` | Argument by index (0-based) | `$ARGUMENTS[0]` → `"123"` |
| `$N` | Shorthand for `$ARGUMENTS[N]` | `$0` → `"123"`, `$1` → `"urgent"` |

### Dynamic Context Injection

Run shell commands before sending content to AI (preprocessing):

```markdown
## PR Context
- PR diff: !`gh pr diff`
- Changed files: !`gh pr diff --name-only`
```

The `` !`command` `` syntax executes immediately; output replaces the placeholder. AI only sees the result.

### Tool Restrictions

Limit which tools AI can use when a skill is active:

```yaml
---
name: safe-reader
description: Read files without making changes
allowed-tools: Read Grep Glob
---
```

### Runtime Variables

| Variable | Description |
|----------|-------------|
| `${CLAUDE_SESSION_ID}` | Current session ID (for logging, correlation) |
| `${CLAUDE_SKILL_DIR}` | Directory containing this SKILL.md |

### Model Override

Specify a different model for skill execution:

```yaml
---
name: quick-lint
description: Fast code lint check
model: claude-haiku-4.5
---
```

### Hooks

Attach lifecycle hooks scoped to a skill:

```yaml
---
name: my-skill
hooks:
  before: "echo 'Starting skill...'"
  after: "echo 'Skill complete.'"
---
```

See [frontmatter-reference.md](references/frontmatter-reference.md) for complete field documentation.

## Skill Scoping

Where you store a skill determines who can use it:

| Scope | Path | Applies To |
|-------|------|------------|
| Enterprise | Managed settings | All users in organization |
| Personal | `~/.claude/skills/<name>/SKILL.md` | All your projects |
| Project | `.claude/skills/<name>/SKILL.md` or `.github/skills/<name>/SKILL.md` | This project only |
| Plugin | `<plugin>/skills/<name>/SKILL.md` | Where plugin is enabled |

**Priority**: Enterprise > Personal > Project (higher wins on name conflict)

> **Note**: Our skills use `.github/skills/` which works with GitHub Copilot. Claude Code uses `.claude/skills/`. Both follow the AgentSkills open standard, so the SKILL.md format is interchangeable.

## Progressive Disclosure

Skills use a three-level loading system:

1. **Metadata** (~100 tokens): `name` + `description` - always loaded
2. **SKILL.md body** (<20,000 tokens): Loaded when skill activates
3. **References/Scripts**: Loaded only when needed

**Guidelines:**
- Keep SKILL.md **under 800 lines** (~20K tokens, ~2% of 1M context window)
- Move detailed docs to `references/`
- Reference files with relative paths

> **Line limit rationale**: With Claude Opus 4.6 (1M context), the constraint is agent attention quality, not context size. Research shows instruction comprehension degrades beyond ~20K tokens for a single document. 800 lines ≈ 20K tokens provides 60% more room than the previous 500-line limit while maintaining quality.

## Skill Refactoring

**Trigger conditions** - Consider refactoring when:
- SKILL.md exceeds **800 lines**
- A single section exceeds **300 lines**
- Reference file has code template >100 lines (move to separate file)
- User requests: "simplify", "too long", "move to references"

📖 **How to refactor:** See [references/skill-refactoring.md](references/skill-refactoring.md)

## Writing Effective Instructions

### Explain the Why (Most Important Principle)

Modern LLMs have strong theory of mind. Rather than heavy-handed MUSTs and NEVERs, **explain the reasoning** behind each instruction. The model will follow instructions more reliably when it understands the purpose.

| Approach | Example | Why It's Better |
|----------|---------|-----------------|
| ❌ Rigid | `ALWAYS use TypeScript. NEVER use JavaScript.` | Model may fight the rule when it seems wrong |
| ✅ Reasoned | `Use TypeScript because the Nitro build system only compiles .ts files — .js files are silently ignored by the pipeline.` | Model understands the constraint and applies it intelligently |

> **Yellow flag**: If you find yourself writing ALWAYS or NEVER in all caps, or building super-rigid structures, pause and reframe. Explain *why* it matters. This produces more humane, powerful, and effective instructions.

### Keep It Lean

Don't just refactor when a skill gets too long — design for leanness from the start:

- **Remove instructions that aren't pulling their weight**. If a test run shows the agent ignores or wastes time on a section, cut it.
- **Read transcripts, not just outputs**. If the skill causes the agent to do unproductive work, the instructions need trimming.
- **Generalize, don't overfit**. If feedback says "the chart is wrong", don't add 10 lines of chart-specific rules — explain the underlying principle the agent missed.

### Instruction Format

| Do | Don't |
|----|-------|
| "Create the file" | "You should create the file" |
| "Run the validation script" | "It would be good to run..." |
| Specific triggers | Vague descriptions |
| Tables for structured data | ASCII box diagrams |
| Bullet lists for decisions | Nested box layouts |
| Explain the why behind rules | Heavy-handed MUST/NEVER |

Include error handling:
```markdown
| Error | Cause | Solution |
|-------|-------|----------|
| `TF401019` | Work item not found | Verify ID and project |
```

### Bundle Repeated Scripts

If you notice that agents independently write similar helper scripts across multiple uses of a skill (e.g., every run creates a `build_chart.py`), that's a strong signal the skill should **bundle that script** in `scripts/`. Write it once and reference it from the skill. This saves every future invocation from reinventing the wheel.

## Iterative Improvement Loop

The most effective way to build high-quality skills is through iteration:

```
Draft → Test → Review → Improve → Repeat
```

1. **Draft** the skill based on user intent and domain knowledge
2. **Test** with 2-3 realistic user prompts to sanity-check the skill's behavior
3. **Review** outputs qualitatively — did the agent do what you expected?
4. **Improve** based on feedback — generalize from specifics, don't overfit
5. **Repeat** until the skill reliably handles diverse inputs

> **Note**: The 2-3 prompts here are quick functional tests of the skill's behavior.
> For formal **description trigger accuracy** testing (should-trigger / should-not-trigger),
> see the [Trigger Testing](#trigger-testing-recommended) section below.

**Key principles during iteration:**
- Compare "with-skill" vs "without-skill" runs to verify the skill actually helps
- Focus improvements on test cases where specific complaints arise — empty feedback means it was fine
- Look for patterns across runs: if every run independently creates similar scripts, bundle them

📖 **Full evaluation methodology:** See [references/skill-evaluation.md](references/skill-evaluation.md) for structured evals, assertions, baseline comparison, benchmark aggregation, and cross-skill conflict testing.

## Self-Assessment (Required)

Every production skill **SHOULD** include a `## Self-Assessment` section:

```markdown
## Self-Assessment

### Usage Validation
This skill should trigger when user mentions:
- [keyword 1]
- [keyword 2]

### Test Scenarios
| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Basic | "..." | ... |

### Known Limitations
- [Limitation]: [workaround]
```

### Trigger Testing (Recommended)

To verify your skill's description triggers correctly, create a set of test queries:

| Type | Count | Purpose | Example |
|------|-------|---------|---------|
| **Should-trigger** | 8-10 | Different phrasings of the same intent | "test my BizChat pipeline", "run E2E test for DAB" |
| **Should-not-trigger** | 8-10 | Near-misses that share keywords but need something different | "what's the BizChat user count?" (analytics, not testing) |

**Critical**: Should-not-trigger queries must be **near-misses**, not obviously irrelevant. "Write a fibonacci function" as a negative test for a pipeline skill is too easy — it doesn't test anything. The valuable negative cases are genuinely tricky edge cases where keywords overlap but intent differs.

See [templates.md](references/templates.md#self-assessment-template) for full template.

## Postmortem Protocol (Recommended)

Enable agent self-improvement when execution reveals skill gaps. When an agent encounters difficulties (multiple retries, workarounds, missing steps), it should:

1. **Detect** - Recognize repeated failures or suboptimal execution
2. **Analyze** - Identify what's missing or incorrect in the skill
3. **Propose** - Ask user for explicit permission:

   > "我刚才发现执行流程有一些问题：[问题描述]。我想修改 skills 来完善下一次的流程，请问你是否同意我去修改？"

4. **Confirm** - Wait for user approval before making any changes
5. **Update** - Make targeted improvements to skill files

**Key Rules:**
- ⚠️ **Wait for user approval before modifying any skill** — unauthorized changes can break other team members' workflows
- Be specific about what went wrong and what will change
- Make minimal, targeted fixes

See [templates.md](references/templates.md#postmortem-protocol-template) for detailed guidance.

## Maintaining Skills

### When to Update
- New capabilities needed
- Workflow or scripts changed
- User feedback indicates confusion

### Update Checklist
- [ ] Update `description` if triggers changed
- [ ] Update workflow steps if process changed
- [ ] Test the skill with real scenarios

## Anti-Patterns

| ❌ Don't | ✅ Do |
|----------|-------|
| Vague descriptions | Specific triggers + keywords |
| Skip "when to use" | Include activation scenarios |
| Passive descriptions that undertrigger | "Pushy" descriptions that list trigger keywords |
| Heavy-handed MUST/NEVER rules | Explain the *why* behind each instruction |
| Overfit to specific test cases | Generalize from feedback patterns |
| 800+ line SKILL.md | Move details to `references/` |
| Duplicate content | Reference external files |
| Keep instructions that agents ignore | Trim unproductive sections |

See [anti-patterns.md](references/anti-patterns.md) for detailed examples.

## External Resources

- [Agent Skills Specification](https://agentskills.io/specification) - Official format specification
- [AgentSkills GitHub](https://github.com/agentskills/agentskills) - Specification repo with docs and validator
- [GitHub Docs: About Agent Skills](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills) - GitHub Copilot integration
- [Claude Code Skills Documentation](https://code.claude.com/docs/en/skills) - Claude Code official skills docs (subagents, hooks, arguments)
- [Example Skills (Anthropic)](https://github.com/anthropics/skills) - Production skill examples

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "create a skill", "new skill", "add skill"
- "skill structure", "SKILL.md format"
- "validate skill", "fix skill"
- "skill authoring", "skill template"
- "refactor skill", "restructure skill", "skill too long"
- "simplify skill", "move to references"

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Create | "Create a new skill called my-test" | Run `init-skill` command |
| Review | "Review my skill for issues" | Apply Content Review Principles |
| Explain | "What files does a skill need?" | Explain structure |
| Fix | "My skill isn't triggering" | Check description |
| Refactor | "This skill is too long" | Apply refactoring strategies iteratively |
| Move | "Move detailed examples to references" | Create reference file, update SKILL.md with summary |

### Health Check

Apply the **Content Review Principles** checklist above to verify skill quality.

### Known Limitations

- No automated batch validation across all skills
- Content review relies on agent judgment, not automated checks
- Content reduction requires iterative approval from user
