# Frontmatter Reference

Complete reference for SKILL.md frontmatter fields.

## Required Fields

### `name`

The unique identifier for your skill.

| Constraint | Value |
|------------|-------|
| Length | 1-64 characters |
| Characters | Lowercase `a-z`, numbers `0-9`, hyphens `-` |
| Format | Must not start or end with `-` |
| Must not contain | Consecutive hyphens `--` |
| Must match | Parent directory name |

**Valid examples:**
```yaml
name: pdf-processing
name: data-analysis
name: code-review
name: nitro-test
```

**Invalid examples:**
```yaml
name: PDF-Processing    # ❌ uppercase not allowed
name: -pdf              # ❌ cannot start with hyphen
name: pdf-              # ❌ cannot end with hyphen
name: pdf--processing   # ❌ consecutive hyphens not allowed
name: my skill          # ❌ spaces not allowed
```

---

### `description`

How AI decides when to use your skill. **This is the most important field.**

| Constraint | Value |
|------------|-------|
| Length | 1-1024 characters |
| Must include | WHAT the skill does |
| Should include | WHEN to use it (triggers) |
| Should include | Keywords that activate it |

**Good examples:**
```yaml
description: Creates new standard dimensions from CSV files, including TypeScript ScopeConnectors and DefaultSNDConfig integration. Use this skill when creating a brand new dimension definition (not propagating an existing one).
```

```yaml
description: Creates and runs E2E tests for Nitro pipelines, including ScopeConnector scaffolding tests and full pipeline validation. Also handles ADF quota management when test deployments fail due to resource limits.
```

**Poor examples:**
```yaml
description: Helps with dimensions.           # ❌ Too vague
description: A useful skill.                  # ❌ No information
description: Processes data files.            # ❌ No trigger context
```

---

## Optional Fields

### `license`

Specifies the license for the skill.

```yaml
license: Apache-2.0
license: MIT
license: Proprietary. See LICENSE.txt for terms.
```

---

### `compatibility`

Environment requirements (max 500 characters).

```yaml
compatibility: Designed for Claude Code (or similar products)
compatibility: Requires git, docker, jq, and access to the internet
compatibility: Windows PowerShell 5.1+ or PowerShell 7+
```

**Note**: Most skills don't need this field.

---

### `metadata`

Custom key-value pairs for additional properties.

```yaml
metadata:
  author: example-org
  version: "1.0"
  category: testing
  last-updated: "2025-01-15"
```

---

### `works-best-at`

Indicates the optimal repository or environment where this skill provides the best results. This helps multi-repo teams understand where skills should be used and supports future skill portability.

> **Note**: `works-best-at` is a custom extension field and should be placed inside `metadata` to comply with the Agent Skills specification.

| Constraint | Value |
|------------|-------|
| Length | 1-256 characters |
| Format | Repository URL, "Any", or YAML multi-line (`>`) for multiple URLs |

**Examples:**
```yaml
metadata:
  author: your-alias
  # Single repository URL
  works-best-at: https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP

metadata:
  author: your-alias
  # Multiple repository URLs (repos may belong to different orgs/projects)
  works-best-at: >
    https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP
    https://dev.azure.com/example-org/Project/_git/AnotherRepo

metadata:
  author: your-alias
  # Works in any repository
  works-best-at: Any
```

**Use cases:**
- Skills that depend on specific file structures or tooling
- Skills tied to specific project configurations (use full URL since repos may be in different orgs/projects)
- Cross-repository skill sharing guidance
- Use "Any" for skills that work universally

---

### `allowed-tools`

Space-delimited list of pre-approved tools the skill may use. When active, the agent can use these tools without per-use permission prompts.

```yaml
allowed-tools: Read Grep Glob
allowed-tools: Bash(git *) Bash(jq *) Read
```

**Use cases:**
- Read-only skills: `allowed-tools: Read Grep Glob`
- Git-focused skills: `allowed-tools: Bash(git *)`
- Unrestricted: omit field (uses default permissions)

---

### `disable-model-invocation` (Claude Code only)

> **Note**: This field only works in Claude Code (`.claude/skills/`). In GitHub Copilot (`.github/skills/`), skills are always auto-triggered by description matching.

Prevents AI from automatically triggering this skill. User must invoke manually with `/skill-name`.

```yaml
disable-model-invocation: true
```

---

### `user-invocable` (Claude Code only)

> **Note**: This field only works in Claude Code.

When set to `false`, hides the skill from the `/` menu. Only AI can invoke it based on context.

```yaml
user-invocable: false
```

---

### `argument-hint`

Hint shown during autocomplete to indicate expected arguments.

```yaml
argument-hint: "[issue-number]"
argument-hint: "[filename] [format]"
argument-hint: "[component] [source-framework] [target-framework]"
```

Arguments are accessible in skill content via `$ARGUMENTS`, `$ARGUMENTS[N]` (0-based index), or `$N` (shorthand).

---

### `context`

Set to `fork` to run the skill in an isolated subagent context. The skill content becomes the subagent's prompt, without access to conversation history.

```yaml
context: fork
```

**Use for:** Research tasks, expensive operations, or skills that benefit from isolation.

---

### `agent`

Specifies which subagent type to use when `context: fork` is set. Options include built-in agents (`Explore`, `Plan`, `general-purpose`) or custom subagent names.

```yaml
context: fork
agent: Explore
```

If omitted when `context: fork` is set, defaults to `general-purpose`.

---

### `model`

Override the default model for this skill's execution.

```yaml
model: claude-haiku-4.5
```

**Use for:** Fast/cheap skills (linting, quick lookups) that don't need the full model, or premium skills requiring advanced reasoning.

---

### `hooks`

Lifecycle hooks scoped to this skill. Execute commands before or after skill runs.

```yaml
hooks:
  before: "echo 'Starting...'"
  after: "echo 'Done.'"
```

See [Claude Code Hooks Documentation](https://code.claude.com/docs/en/hooks#hooks-in-skills-and-agents) for configuration format.

---

## Complete Example

```yaml
---
name: nitro-test
description: Creates and runs E2E tests for Nitro pipelines, including ScopeConnector scaffolding tests and full pipeline validation. Also handles ADF quota management when test deployments fail due to resource limits.
license: Proprietary
compatibility: Requires Node.js 18+ and yarn
metadata:
  author: nitro-team
  version: "2.0"
  works-best-at: https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP
---
```

## Complete Example (with Claude Code Advanced Fields)

> **Note**: Fields marked "Claude Code only" in this document (e.g., `disable-model-invocation`, `user-invocable`) are included for reference but only take effect in Claude Code environments.

```yaml
---
name: deploy-production
description: Deploy the application to production environment with validation.
disable-model-invocation: true   # Claude Code only
argument-hint: "[environment] [version]"
context: fork
agent: general-purpose
allowed-tools: Bash(git *) Bash(az *) Read
hooks:
  before: "echo 'Pre-deploy check...'"
  after: "echo 'Deploy complete.'"
metadata:
  author: devops-team
  version: "1.0"
  works-best-at: Any
---
```

## String Substitution Variables

These variables are replaced at runtime in skill content:

| Variable | Description | Example |
|----------|-------------|---------|
| `$ARGUMENTS` | All arguments passed when invoking | `/deploy staging v2.1` → `"staging v2.1"` |
| `$ARGUMENTS[N]` | Specific argument by 0-based index | `$ARGUMENTS[0]` → `"staging"` |
| `$N` | Shorthand for `$ARGUMENTS[N]` | `$0` → `"staging"`, `$1` → `"v2.1"` |
| `${CLAUDE_SESSION_ID}` | Current session ID | For logging and correlation |
| `${CLAUDE_SKILL_DIR}` | Skill's SKILL.md directory | For referencing bundled scripts |

## Dynamic Context Injection

The `` !`command` `` syntax runs shell commands before sending content to AI:

```markdown
## Current State
- Branch: !`git branch --show-current`
- Status: !`git status --short`
- PR diff: !`gh pr diff`
```

Commands execute immediately; output replaces the placeholder. AI only sees the final rendered content.
