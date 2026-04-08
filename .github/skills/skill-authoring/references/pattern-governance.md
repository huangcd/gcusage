# Pattern Governance Rules

This file defines the five skill design patterns, their detection signals, and pattern-specific governance checklists.

## Severity Levels

All governance rules use these severity levels (lowercase):

| Level | Meaning | Action |
|-------|---------|--------|
| `error` | Must fix — skill will malfunction or violate a hard requirement | Block review approval |
| `warning` | Should fix — skill works but has quality/reliability gaps | Recommend fixing before merge |
| `info` | Consider — optional improvement, nice-to-have | No action required |

## Pattern Detection Signals

| Pattern | Detection Signals |
|---------|-------------------|
| **Tool Wrapper** | References `references/*.md` as conventions/rules; instructions say "load" or "apply" rules to user's code |
| **Generator** | References `assets/*.md` as templates; has fill-in-the-blank steps; output format is fixed |
| **Reviewer** | References a checklist/rubric; produces findings grouped by severity; scores or rates input |
| **Inversion** | Has a question list or phased Q&A; contains gating like "DO NOT proceed until answered" |
| **Pipeline** | Has numbered Steps/Phases; sequential execution; gate conditions between steps |

Skills often combine patterns (e.g., Pipeline + Reviewer, Generator + Inversion). Detect all that apply.

## Pipeline Governance

| Check | Severity | Rule |
|-------|----------|------|
| Gate conditions | error | Steps with side effects (deploy, create, delete) MUST have an explicit gate or completion check. Read-only steps (view, search) can rely on tool output |
| Failure handling | error | Each step must define what happens on failure (retry, skip, escalate) |
| Input/output contract | warning | Each step should document what it receives and what it produces |
| Skip prevention | warning | Instructions should explicitly forbid skipping steps |

## Tool Wrapper Governance

| Check | Severity | Rule |
|-------|----------|------|
| Knowledge externalized | error | Domain knowledge MUST be in `references/` files, not hardcoded in SKILL.md instructions |
| On-demand loading | warning | Instructions should say "load references/X.md WHEN [condition]", not "always load" |
| Trigger keywords | warning | Description should list specific library/framework keywords that activate the skill |

## Generator Governance

| Check | Severity | Rule |
|-------|----------|------|
| Template externalized | error | Output templates MUST be in `assets/` or `references/` — not inline in SKILL.md. Use `assets/` for fill-in-the-blank templates; `references/` for structural guides the agent interprets |
| Variable documentation | warning | All template variables should be listed with descriptions |
| Style guide separation | warning | Formatting rules should be in `references/`, not mixed with template |

## Reviewer Governance

| Check | Severity | Rule |
|-------|----------|------|
| Checklist externalized | error | Review criteria MUST be in `references/` file, not hardcoded in instructions |
| Severity levels defined | error | Must define severity classification (e.g., error/warning/info) |
| Structured output enforced | error | Review output MUST follow the defined format (findings by severity, score, recommendations) — because downstream tooling may parse it for CI integration |

## Inversion Governance

| Check | Severity | Rule |
|-------|----------|------|
| Question completeness | error | All questions must be listed explicitly — agent should not invent questions |
| Hard gate | error | Must contain "DO NOT start [action] until all questions are answered" |
| Skip handling | warning | Should handle cases where user says "skip" or provides partial answers |

## MCP Dependency Governance

Applies to ALL patterns when MCP tools are referenced.

| Check | Severity | Rule |
|-------|----------|------|
| MCP referenced without Step 0 | error | Skill uses MCP tools but has no environment check — agent may fail mid-workflow |
| Step 0 not blocking | error | Environment check must be a hard gate, not a soft warning |

### Required Step 0 Template

```
Step 0: Environment Check (BLOCKING)
1. Parse skill instructions for MCP tool references
2. For each MCP tool dependency, call a lightweight probe:
   - alwayson-mcp: find_entity_by_pattern({ pattern: "test" })
   - playwright: browser_snapshot()
   - Other MCP: any read-only call
3. If ANY MCP is unreachable:
   - Report which MCP failed and the error message
   - Guide user to check .mcp.json configuration
   - HARD GATE: Do NOT proceed to Step 1
4. All MCP tools responsive → proceed
```
