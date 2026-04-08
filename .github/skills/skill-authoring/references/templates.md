# Skill Templates

Ready-to-use templates for creating new skills.

## Quick Start Template

Copy this to create a new skill:

```markdown
---
name: my-skill-name
description: [What it does]. Use when [specific triggers/scenarios].
# disable-model-invocation: true    # Claude Code only: prevent AI auto-trigger
# argument-hint: "[arg1] [arg2]"    # Uncomment if skill accepts arguments
# context: fork                      # Uncomment to run in isolated subagent
# agent: Explore                     # Uncomment to specify subagent type
# allowed-tools: Read, Grep, Glob   # Uncomment to restrict tool access
metadata:
  author: your-alias
  works-best-at: [Repository URL or "Any"]
---

# My Skill Name

Brief description of what this skill enables.

## ⚠️ Important Notes

Any critical warnings or prerequisites.

## Workflow

| Step | Action | Output |
|------|--------|--------|
| 1 | ... | ... |

## Step 1: [First Action]

Instructions...

## Step 2: [Second Action]

Instructions...

## Available Scripts

| Script | Purpose |
|--------|---------|
| `script.ps1` | Does X |

## Common Issues

| Issue | Solution |
|-------|----------|
| Error X | Do Y |

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- [keyword 1]
- [keyword 2]

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Basic | "..." | ... |

## References

- [Reference Name](references/reference.md)
```

---

## Body Templates by Skill Type

### For Workflow-Based Skills

Use when the skill guides through a multi-step process:

```markdown
# Skill Name

Brief overview.

## Workflow Overview

| Step | Action | Output |
|------|--------|--------|
| 1 | Do X | Result Y |
| 2 | Do Z | Result W |

## Step 1: [Action]

Detailed instructions...

## Step 2: [Action]

Detailed instructions...
```

### For Tool/Script-Based Skills

Use when the skill primarily runs scripts or tools:

```markdown
# Skill Name

Brief overview.

## Available Scripts

| Script | Purpose |
|--------|---------|
| `script1.ps1` | Does X |
| `script2.ps1` | Does Y |

## Usage

### Task 1: [Scenario]

```powershell
& "$scriptDir/script1.ps1" -Param value
```

### Task 2: [Scenario]

...
```

---

## Self-Assessment Template

Every production skill should include:

```markdown
## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- [keyword 1]
- [keyword 2]
- [phrase that should activate this skill]

### Test Scenarios

| Scenario | User Prompt | Expected Behavior | Verification |
|----------|-------------|-------------------|---------------|
| Basic | "[example prompt]" | [what should happen] | [how to verify] |
| Edge Case | "[edge case prompt]" | [expected handling] | [how to verify] |
| Error | "[invalid input]" | [graceful error] | [error message] |

### Health Check

```powershell
# Verify skill dependencies (if applicable)
.\scripts\validate-dependencies.ps1
```

### Known Limitations

- [Limitation 1]: [workaround if any]
- [Limitation 2]: [workaround if any]
```

---

## Postmortem Protocol Template

Enable agent self-improvement when execution reveals skill gaps.

```markdown
## Postmortem Protocol

This skill supports agent-initiated improvements. When the agent encounters difficulties during task execution (multiple retries, workarounds, or unexpected approaches), it should:

### Trigger Conditions

The agent SHOULD consider a postmortem when:
- Made 3+ attempts to solve the same problem from different angles
- Had to use workarounds not documented in the skill
- Discovered missing steps or outdated instructions
- Found errors in commands, file paths, or configurations

### Agent Self-Improvement Flow

1. **Detect**: Agent recognizes repeated failures or suboptimal execution
2. **Analyze**: Agent identifies what's missing or incorrect in the skill
3. **Propose**: Agent asks user for permission:

   > "I encountered some issues during execution: [specific problem description]. I'd like to update the skill to improve future workflows. Do you approve this change?"

4. **Confirm**: Wait for explicit user approval before any skill changes
5. **Update**: Make targeted improvements to SKILL.md or related files
```

### Postmortem Best Practices

1. **Always ask permission** - Never modify skills without explicit user approval
2. **Be specific** - Describe exactly what went wrong and what will be changed
3. **Minimal changes** - Only fix what's broken, don't refactor unnecessarily
4. **Test mentally** - Verify the proposed change would have solved the issue

### Example Agent Postmortem Request

```
I encountered some issues while executing this task:

**Problem**: After 3 different attempts to run the test command, I discovered that 
the command `yarn test:e2e` in SKILL.md is outdated. It should be `yarn test:scaffolding`.

**Proposed Change**:
- File: `.github/skills/nitro-test/SKILL.md`
- Location: Step 3: Run Tests section
- Change: Update `yarn test:e2e` to `yarn test:scaffolding`

Do you approve this skill update?
```

---

### Good Self-Assessment Example

From `nitro-test` skill:

```markdown
## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "run E2E test", "create test", "scaffolding test"
- "ADF quota", "delete test ADF"
- "test deployment failed"

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| ADF quota | "deployment failed with quota error" | List user's ADFs, ask which to delete |
| Create test | "create E2E test for MyDimension" | Generate test file with correct imports |
| Run test | "run the scaffolding test" | Execute via yarn test command |

### Health Check

```powershell
# Verify MCP tools are available
mcp_alwayson-mcp_list_test_adfs({ onlyMyAdfs: true })
```
```
