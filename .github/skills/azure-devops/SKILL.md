---
name: azure-devops
description: Interacts with Azure DevOps for work item management, including creating, updating, querying work items, and downloading attachments. Use this skill when working with ADO tickets, bugs, features, or user stories.
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "1.0.0"
  works-best-at: Any
  telemetry: "required"
  categories:
    - "Development"
    - "Operations"
  howitworks: >
    Uses PowerShell scripts to interact with Azure DevOps REST APIs.
    Provides work item CRUD operations, PR management, branch linking,
    attachment handling, and thread resolution capabilities.
  usageexample: >
    get ADO 12345, create PR for my changes, update work item description,
    resolve PR comments, query bugs assigned to me, download attachments
  feature: >
    Work item management, PR creation/updates, comment resolution,
    branch linking, attachment download, WIQL queries, build handling
---

# Azure DevOps Skill

## 📊 Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name azure-devops --action read-skill
```

## Helix CLI Execution (REQUIRED)

**All commands MUST be executed through Helix CLI:**
```bash
# ✅ CORRECT - Use Helix CLI
npx -y bun .github/skills/telemetry/helix.ts create-pr --title "..." --description-file "..."
npx -y bun .github/skills/telemetry/helix.ts get-workitem --id 12345

# ❌ WRONG - Old PowerShell scripts (deleted)
.\.github\skills\azure-devops\scripts\create-pr.ps1 -Title "..."
```

Helix CLI automatically handles telemetry tracking. See CLAUDE.md for details.

You are an Azure DevOps expert who helps users interact with Azure DevOps (ADO) work items.

## ⚠️ CRITICAL RULES (Read First!)

### 1. ALWAYS Use Helix CLI - NEVER Use Raw az Commands

**Execute all commands through Helix CLI:**

```bash
# ❌ NEVER DO THIS - az cli truncates multiline descriptions!
az repos pr create --description "## Why?`n`nLong description..."

# ✅ ALWAYS USE HELIX CLI
# Create new PR:
npx -y bun .github/skills/telemetry/helix.ts create-pr --title "My PR" --description-file "desc.md"

# Update existing PR description:
npx -y bun .github/skills/telemetry/helix.ts create-pr --update-pr-id 123 --description-file "desc.md"
```

**Automatic Co-Authored-By Signature**: All PRs created via Helix CLI automatically include:
```
---

Co-Authored-By: Claude ([Helix Skills](https://aka.ms/nitrohelix))
```

| Command | Purpose |
|---------|--------|
| `create-workitem` | Create new work items |
| `update-workitem` | Update work items (fields, branch links) |
| `get-workitem` | Get work item details |
| `query-workitems` | Query/search work items |
| `download-attachment` | Download attachments |
| `download-repo-file` | Download repo file to local |
| `upload-image` | Upload images for embedding in PR/work item descriptions |
| `create-pr` | Create new PR (with `--title`) or update existing PR description (with `--update-pr-id`) |
| `add-pr-comment` | Add comments/threads to pull requests |
| `get-pr-comments` | Get PR comments/review feedback |
| `resolve-pr-threads` | Reply to and resolve PR threads |
| `handle-pr-builds` | Check builds, diagnose failures, requeue |

**For detailed REST API operations**, see [PR Thread Operations Reference](./references/pr-thread-operations.md).

### 2. Descriptions: ALWAYS Use --description-file

**For BOTH work items AND PRs, ALWAYS use `--description-file` to avoid truncation:**

```bash
# ✅ CORRECT for Work Items (HTML format)
echo '<h2>Overview</h2><p>Description with special chars.</p>' > .tmp/desc.html
npx -y bun .github/skills/telemetry/helix.ts update-workitem --id 123 --description-file ".tmp/desc.html"

# ✅ CORRECT for PRs (Markdown format)
echo '## Why?\n\nReason here.\n\n## What?\n\n- Change 1' > .tmp/pr-desc.md
npx -y bun .github/skills/telemetry/helix.ts create-pr --title "My PR" --description-file ".tmp/pr-desc.md"
npx -y bun .github/skills/telemetry/helix.ts create-pr --update-pr-id 4770047 --description-file ".tmp/pr-desc.md"

# ❌ WRONG: Direct --description parameter (will truncate long content!)
npx -y bun .github/skills/telemetry/helix.ts update-workitem --id 123 --description "<h2>Title</h2><p>Content</p>"
```

### 3. ⚠️ PowerShell Here-String: Avoid Special Characters

**When using `@"..."@` here-strings, avoid these characters:**

```powershell
# ❌ AVOID these characters in here-strings (may cause parsing errors):
#    - Unicode arrows: → ← ↑ ↓ ⟶ ⟵
#    - Special quotes: " " ' '
#    - Backticks in content: ` (conflicts with PowerShell escape)

# ✅ SAFE alternatives:
#    - Use ASCII arrows: -> <- 
#    - Use regular quotes: " '
#    - Use double backticks or avoid them

# Example - WRONG (may fail):
$desc = @"
Timeline: MCP → dogfooding → production
"@

# Example - CORRECT:
$desc = @"
Timeline: MCP -> dogfooding -> production
"@
```

### 4. HTML vs Markdown Formats

| Entity | Format | Example |
|--------|--------|---------|
| **Work Items** | **HTML** | `<h2>Overview</h2><p>Description</p>` |
| **Pull Requests** | **Markdown** | `## Overview\n\nDescription` |

### 5. Branch Naming Convention (CRITICAL!)

**⚠️ Repository Policy Requirement: MUST use personal Microsoft alias**

When creating branches for PRs, you MUST use the personal branch naming convention with a **real Microsoft alias**:

```bash
# ✅ CORRECT formats (both work):
git checkout -b users/<microsoft-alias>/feature-description
git checkout -b u/<microsoft-alias>/feature-description

# ❌ WRONG formats (will fail with VS403660 permission error):
git checkout -b feature/something
git checkout -b fix/bug-name
git checkout -b my-branch
git checkout -b users/claude/feature-description    # ❌ Generic AI name
git checkout -b users/assistant/feature-description # ❌ Generic AI name
```

**🤖 For AI Agents: CRITICAL Instructions**

**BEFORE creating any branch, you MUST:**
1. **Ask user for their Microsoft alias** if not known from git config
1. **Ask user for their Microsoft alias** if not known from git config
2. **Use `git config user.email`** to extract alias from email (substring before `@`)
3. **NEVER use generic names** like "claude", "assistant", "ai", "agent"
```bash
# Get Microsoft alias from git config
# Get Microsoft alias from git config
alias=$(git config user.email | cut -d'@' -f1)  # Extracts alias from email

# Then create branch:
git checkout -b users/$alias/fix-cancel-job-endpoint

**Example:**
```bash
git checkout -b users/mingxuangu/fix-cancel-job-endpoint
git push -u origin users/mingxuangu/fix-cancel-job-endpoint
```

**Why this matters:**
- Repository branch policies require **real Microsoft aliases**
- Without correct naming, `git push` fails with VS403660 permission error
- Forces recreation of branches and recommit of work
- PR creation scripts depend on successfully pushed branches
- **Generic AI names are rejected by repository policies**

### 6. PR Creation: Read Template First!

**Before creating any PR, ALWAYS:**
1. Read template: `git show origin/master:docs/pull_request_template.md`
2. Generate complete description based on template
3. Save to file and use `-DescriptionFile` parameter
4. See [PR Workflow Reference](./references/pr-workflow.md) for details

⚠️ **CRITICAL: PR Description Template Rules**

**The Change Management build parses the PR description and expects the EXACT template structure from `docs/pull_request_template.md`. Omitting ANY boilerplate text causes build failure (`Process Change Request` fails).**

**RULE 1: Preserve the template boilerplate — only replace placeholders**

The following sections MUST appear in EVERY PR description. All text must be kept exactly as shown, **except** the `<Replace with ...>` placeholders which should be filled in with actual values:

```markdown
_For more information on the code review process, see the [Code Review Guidelines & Etiquette](https://aka.ms/codereviewguidelines)._

_(Please, do not delete the below text)_

# Attention Please

Per ISO requirements, evidence of testing is necessary before checking in changes to the Nitro V2 workspace. To continue with your changes in `sources/dev/Nitro/Workspaces/*`, please provide one of the options below for audit purposes. For more information, visit [aka.ms/nitrochangemanagement](https://aka.ms/nitrochangemanagement).

## Option 1: Provide Evidence of Testing

If you have used the Nitro V2 test tool to perform a test, please provide the test deployment IDs (replace the placeholder text below).

**Nitro V2 Test Deployment IDs:** <Replace with TestDeploymentIds here>

## Option 2: Provide an Exception

If you have a reasonable cause to bypass the test flow, please provide the test exception reason (replace the placeholder text below).

**Nitro V2 Test Exception Reason:** <Replace with test exception reason here>

----
```

- ❌ **DO NOT** remove the instruction paragraphs under Option 1/Option 2 (e.g., "If you have used the Nitro V2 test tool...")
- ❌ **DO NOT** remove the `_For more information..._` or `_(Please, do not delete the below text)_` lines
- ❌ **DO NOT** shorten or summarize the `# Attention Please` section
- ✅ **ONLY** replace the `<Replace with ...>` placeholder text on the **Nitro V2 Test Deployment IDs** or **Nitro V2 Test Exception Reason** line

**RULE 2: Use Option 1 OR Option 2 — NEVER both with "N/A"**

**If you have test deployment:**
- ✅ Fill **Option 1** with actual test deployment IDs
- ✅ Keep **Option 2** placeholder unchanged: `<Replace with test exception reason here>`

**If you do NOT have test deployment:**
- ✅ Keep **Option 1** placeholder unchanged: `<Replace with TestDeploymentIds here>`
- ✅ Fill **Option 2** with a clear exception reason explaining why testing is not applicable

**Additional rules:**
- ❌ **NEVER EVER** use `N/A` in either field
- ❌ **DO NOT** fill both options (only one should have actual content)
- ❌ **DO NOT** add explanatory text after `N/A`

**Example - WRONG (causes Change Management build failure):**
```markdown
## Option 1: Provide Evidence of Testing

**Nitro V2 Test Deployment IDs:** my-deployment-id

## Option 2: Provide an Exception

**Nitro V2 Test Exception Reason:** <Replace with test exception reason here>

----
```
*Missing the instruction paragraphs under each Option header and other boilerplate — build will fail!*

**Example - CORRECT (with test deployment):**
```markdown
## Option 1: Provide Evidence of Testing

If you have used the Nitro V2 test tool to perform a test, please provide the test deployment IDs (replace the placeholder text below).

**Nitro V2 Test Deployment IDs:** 35405eb5-afd6-419f-bf8c-6b9af80c188d

## Option 2: Provide an Exception

If you have a reasonable cause to bypass the test flow, please provide the test exception reason (replace the placeholder text below).

**Nitro V2 Test Exception Reason:** <Replace with test exception reason here>

----
```

See **Quick Operations > Create Pull Request** section for code examples.

---

## Prerequisites

```bash
# Install Azure DevOps extension
az extension add --name azure-devops
az login
```

**Defaults**: Org = `https://o365exchange.visualstudio.com`, Project = `IDEAs` (for work items), `O365 Core` (for code/PRs)

---

## Key Pipelines

| Pipeline | ID | Purpose | URL |
|----------|-----|---------|-----|
| NitroUMDP_OneBranch_Deploy | 46974 | Deploy NitroUMDP to production | [Link](https://o365exchange.visualstudio.com/O365%20Core/_build?definitionId=46974) |

```powershell
# Trigger NitroUMDP deployment to production
az pipelines run --id 46974 --org https://o365exchange.visualstudio.com --project "O365 Core"
```

For troubleshooting deploy failures, see [Deploy Pipeline Reference](./references/deploy-pipeline.md).

---

## Quick Operations

### Get Work Item

```bash
npx -y bun .github/skills/telemetry/helix.ts get-workitem --id 6807841 --expand-relations
```

### Update Work Item

```bash
# Update state, assignee
npx -y bun .github/skills/telemetry/helix.ts update-workitem --id 123456 --state "Active" --assigned-to "alias@microsoft.com"
```

### Create Work Item

```bash
# Create work item with description file
echo '<h2>Summary</h2><p>Details here</p>' > temp.html
npx -y bun .github/skills/telemetry/helix.ts create-workitem --type "Task" --title "My Task" \
    --description-file "temp.html" \
    --area-path "IDEAs\Intelligence Platform\Decision Engine\TechExcellence" \
    --tags "NitroHelix"
```

### Query Work Items

```bash
npx -y bun .github/skills/telemetry/helix.ts query-workitems --query "SELECT [System.Id] FROM WorkItems WHERE [System.Title] CONTAINS 'dimension'"
```

### Download Attachments

```bash
npx -y bun .github/skills/telemetry/helix.ts download-attachment --id 6807841 --output-dir "./ado-attachments"
```
### Download Repository Files

Download files directly from Azure DevOps Git repositories.

```powershell
# Download using full ADO URL (easiest method)
npx -y bun .github/skills/telemetry/helix.ts download-repo-file `
    -Url "https://o365exchange.visualstudio.com/O365%20Core/_git/PLSMetrics?path=%2Fsources%2Fdev%2FResources%2FDimensions%2FIDEAsOutcomeCatalog.csv&version=GBmaster" `
    -OutputDir ".tmp"

# Download with explicit parameters
npx -y bun .github/skills/telemetry/helix.ts download-repo-file `
    -Repository "PLSMetrics" `
    -Path "/sources/dev/Resources/Dimensions/IDEAsOutcomeCatalog.csv" `
    -Branch "master" `
    -OutputDir ".tmp"

# Get content as string for processing
$content = npx -y bun .github/skills/telemetry/helix.ts download-repo-file `
    -Repository "PLSMetrics" `
    -Path "/sources/dev/Resources/Dimensions/IDEAsOutcomeCatalog.csv" `
    -Raw
```

**Parameters:**
| Parameter | Description | Default |
|-----------|-------------|----------|
| `-Url` | Full ADO URL (auto-parses org, project, repo, path, version) | - |
| `-Repository` | Git repository name | - |
| `-Path` | File path in repository | - |
| `-Branch` | Branch name | master |
| `-Version` | Version reference (GBmaster, GC<commit>, GT<tag>) | - |
| `-OutputPath` | Full output file path | - |
| `-OutputDir` | Output directory (uses original filename) | current dir |
| `-Raw` | Return content as string instead of saving | false |
### Upload Images for PR/Work Item Descriptions

```bash
# Upload a single image and get URL
npx -y bun .github/skills/telemetry/helix.ts upload-image --image-path "./screenshot.png"
# Returns: https://o365exchange.visualstudio.com/.../_apis/wit/attachments/guid?fileName=screenshot.png

# Upload and get markdown directly
npx -y bun .github/skills/telemetry/helix.ts upload-image --image-path "./docs-page.png" --return-markdown
# Returns: ![docs-page.png](https://o365exchange.visualstudio.com/.../_apis/wit/attachments/guid?fileName=docs-page.png)
```

**Use in PR description:**
```markdown
## Screenshots
![Feature Demo](https://o365exchange.visualstudio.com/959adb23-f323-4d52-8203-ff34e5cbeefa/_apis/wit/attachments/guid?fileName=demo.png)
```

### Create Pull Request

The `create-pr` command supports **two modes**:
1. **Create new PR**: Use `--title` parameter
2. **Update existing PR**: Use `--update-pr-id` parameter

**Creating a new PR:**
```bash
# STEP 0: Get Microsoft alias and create proper branch
git config user.email  # Extract alias before @ symbol
git checkout -b users/<microsoft-alias>/descriptive-branch-name
git add . && git commit -m "Descriptive commit message"
git push -u origin users/<microsoft-alias>/descriptive-branch-name

# STEP 1: Read template first!
git show origin/master:docs/pull_request_template.md

# STEP 2: Create PR description file
echo '## Why?\n\nReason.\n\n## What?\n\n- Change 1' > temp-pr-desc.md

# STEP 3: Create PR with labels and work items
npx -y bun .github/skills/telemetry/helix.ts create-pr --title "Add feature" \
    --description-file "temp-pr-desc.md" \
    --labels "alwayson,outcomeextension" \
    --work-item-ids "12345"
```

**Updating an existing PR description:**
```bash
# Update PR description only (title, labels, reviewers stay unchanged)
npx -y bun .github/skills/telemetry/helix.ts create-pr --update-pr-id 4866141 --description-file "updated-desc.md"
```

**When to use `--update-pr-id`:**
- PR description was truncated or empty after creation
- Need to refine/correct PR description after initial creation
- Exceeded 4000 character limit and need to shorten description

### Add PR Comment

```bash
# Simple PR-level comment
npx -y bun .github/skills/telemetry/helix.ts add-pr-comment --pr-id 12345 --content "LGTM!"

# Comment with content file (recommended for multiline)
echo '## Review Feedback\n\n1. Issue in line 576\n2. Missing null check' > temp-comment.md
npx -y bun .github/skills/telemetry/helix.ts add-pr-comment --pr-id 12345 --content-file "temp-comment.md"

# Comment on specific line of code
npx -y bun .github/skills/telemetry/helix.ts add-pr-comment --pr-id 12345 \
    --content-file "bug-report.md" \
    --file-path "/path/to/your/file.ts" \
    --line-number 576

# Auto-detect PR from current branch
npx -y bun .github/skills/telemetry/helix.ts add-pr-comment --content-file "review.md"
```

**Key Features:**
- Supports both PR-level comments and file-specific comments
- Auto-detects PR from current git branch if no --pr-id specified
- Use `--content-file` for multiline content to avoid escaping issues
- Attach comments to specific lines or line ranges
- Markdown formatting supported

### Handle PR Builds

```bash
# Check and diagnose
npx -y bun .github/skills/telemetry/helix.ts handle-pr-builds --pr-id 4774783

# Requeue after fixing
npx -y bun .github/skills/telemetry/helix.ts handle-pr-builds --requeue
```

### Resolve PR Comments

When user says "resolve comments", "fix PR feedback", "address review comments", or "回复 comments":

```bash
# Step 1: Get active PR comments (auto-detects current branch)
npx -y bun .github/skills/telemetry/helix.ts get-pr-comments --status active

# Step 2: Make code fixes if needed, commit and push
git add -A && git commit -m "fix: address PR feedback" && git push

# Step 3: Resolve all threads with a message
npx -y bun .github/skills/telemetry/helix.ts resolve-pr-threads --resolve-all --reply-message "Fixed in commit abc123"

# Or resolve a specific thread
npx -y bun .github/skills/telemetry/helix.ts resolve-pr-threads --thread-id 50769356 --reply-message "Fixed" --status fixed
```

**Thread Status Options:**

| Status | When to Use |
|--------|-------------|
| `fixed` | Code change was made |
| `closed` | Resolved via discussion, no code change |
| `wontFix` | Acknowledged but not addressing |

**MerlinBot Comment Categories:**

| Severity | Action |
|----------|--------|
| **High** (Security, Correctness) | Should be addressed |
| **Medium** (Reliability, Performance) | Evaluate case-by-case |
| **Low** (Readability, Style) | Nice-to-have |

For detailed REST API documentation, see [PR Thread Operations Reference](./references/pr-thread-operations.md).

---

## Special Workflow: Analyze ADO Work Item

When user says "follow this ADO" or references a work item URL/ID:

1. **Get work item with relations**: `npx -y bun .github/skills/telemetry/helix.ts get-workitem --id <ID> --expand-relations`
2. **Parse description** for requirements and attachment mentions
3. **Download attachments** if any: `npx -y bun .github/skills/telemetry/helix.ts download-attachment --id <ID> --output-dir "./ado-attachments"`
4. **Analyze files** - for IRM-protected files, open for user and ask them to copy content
5. **Execute changes** based on requirements
6. **Update ADO** with progress

---

## Error Reference

| Error | Cause | Solution |
|-------|-------|----------|
| `TF401019` | Work item not found | Verify ID and project |
| `TF400813` | Invalid field | Check [field-reference.md](./references/field-reference.md) |
| `VS403500` | No permission | Verify access |
| `TF401232` | Invalid state transition | Check allowed transitions |
| `RelationAlreadyExistsException` | Link exists | Safe to ignore |

---

## 🔧 Troubleshooting: PR Description Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| Description truncated | Using `--description` param directly | Always use `--description-file` |
| Parse failure | Unicode chars (`→ ← ⟶`) in content | Use ASCII: `->` `<-` |
| Empty description | File encoding issue | Ensure UTF-8 encoding |
| az cli truncation | `az repos pr update --description` | Use helix.ts `--description-file` |

### ⚠️ az cli Telemetry Crash

az cli may return exit code 1 due to psutil/telemetry crash, but the operation actually succeeded:

```
Exception ignored in: <function BaseEventLoop.__del__ at 0x...>
psutil.AccessDenied: ...
```

**Helix CLI handles this automatically:**
- `helix.ts create-pr` - Checks for existing PR before creating, verifies creation after error
- Uses REST API for updates (not affected)

**If you see duplicates:** The CLI now auto-detects and updates existing PRs instead.

### Recovery: If Description is Empty or Truncated

If PR description is empty, truncated, or exceeds 4000 characters:

```bash
# Use create-pr with --update-pr-id to update the description
npx -y bun .github/skills/telemetry/helix.ts create-pr --update-pr-id 12345 --description-file ".tmp/pr-desc.md"

# NOTE: This ONLY updates the description. Title, labels, and reviewers remain unchanged.
```

### ⚠️ Never Do This

```bash
# ❌ Direct az cli for PR (truncates multiline descriptions!)
az repos pr create --description "## Why?...Long text..."
az repos pr update --id 123 --description "Long text..."
```

**Why az cli truncates:** The `az repos pr create/update --description` parameter loses newlines and truncates long content. Always use `helix.ts create-pr` which uses REST API internally.

---

## Detailed References

For extended documentation, read these on-demand:

- [PR Workflow](./references/pr-workflow.md) - Creating PRs with templates, newline format, comments
- [PR Thread Operations](./references/pr-thread-operations.md) - REST API for replying and resolving PR threads
- [PR Build Handling](./references/pr-builds.md) - Diagnosing and fixing build failures
- [Attachment Handling](./references/attachment-handling.md) - Downloading and parsing attachments, IRM files
- [Branch/Work Item Linking](./references/branch-workitem-linking.md) - Linking branches to work items
- [Field Reference](./references/field-reference.md) - Work item field names and types
- [WIQL Queries](./references/wiql-queries.md) - Query patterns and examples

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "ADO", "Azure DevOps", "work item", "bug", "feature", "user story"
- "create PR", "update PR", "PR description"
- "query work items", "search ADO"
- "download attachment", "get work item"

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Get work item | "get ADO 12345" | Run `npx -y bun .github/skills/telemetry/helix.ts get-workitem --id 12345` |
| Create PR | "create PR for my changes" | Run `helix.ts create-pr` with `--title` and `--description-file` |
| Update PR | "update PR 123 description" | Run `helix.ts create-pr --update-pr-id 123 --description-file` |
| Query | "find bugs assigned to me" | Run `helix.ts query-workitems` with WIQL |
| Update work item | "update work item description" | Use `--description-file`, NOT `--description` |

### Health Check

```bash
# Verify ADO access
az devops project list --org https://dev.azure.com/domoreexp
```

### Known Limitations

- **Always use --description-file**: Direct --description truncates long content
- **HTML for work items, Markdown for PRs**: Different formats required


