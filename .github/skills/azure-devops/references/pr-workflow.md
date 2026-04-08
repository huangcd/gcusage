# Pull Request Creation Workflow

## Overview

Use the `create-pr.ps1` script to create PRs with properly formatted descriptions.

**Script location**: `.github/skills/azure-devops/scripts/create-pr.ps1`

## Why Use the Script?

The standard `az repos pr create --description` command **truncates multiline descriptions** at the first newline. The script works around this by:
1. Creating the PR with a placeholder description
2. Using REST API to update the description with proper formatting
3. Automatically converting ` ``n ` to actual newlines

## Branch Naming Convention

**All new branches MUST follow this format:**
```
u/<username>/<feature-name>
```

Examples:
- `u/contoso/add-inputmethod-dimension`
- `u/johndoe/fix-pipeline-bug`

The script can automatically create branches with the correct format using `-CreateBranch -FeatureName`.

---

## ⚠️ CRITICAL: Template-Driven PR Description

**The LLM MUST follow this workflow when creating PRs:**

1. **Read the PR template first**: Use `git show origin/master:docs/pull_request_template.md` to get the latest template from master branch
2. **Analyze the changes**: Review git diff and understand what was changed
3. **Generate complete description**: Create the full PR description based on the template requirements
4. **Create the PR**: Call the script with the generated description

## ⚠️ CRITICAL: Newline Format in Description

**When passing the `-Description` parameter, you MUST use ` ``n ` (double backtick + n) for newlines in the string.**

The script will automatically convert ` ``n ` to actual newlines before sending to the REST API.

**Example:**
```powershell
# CORRECT: Use ``n for newlines
$description = "## Why?``n``nBecause X.``n``n## What?``n``n- Change 1``n- Change 2"

# WRONG: Do not use actual newlines in the command line string
```

---

## Complete Workflow Example

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# Step 1: Read the PR template from master branch (ALWAYS get latest)
git show origin/master:docs/pull_request_template.md

# Step 2: LLM analyzes git diff to understand changes
git diff --cached  # or git diff origin/master...HEAD

# Step 3: LLM generates complete description based on template
# Use ``n for newlines (the script will convert them)
#
# ⚠️ CRITICAL: "Attention Please" Section Rules
#   - Option 1: Test Deployment IDs
#     * Use ONLY valid GUIDs if you ran actual tests
#     * If no test was run, put ONLY "N/A" - NO additional text after N/A!
#     * ❌ WRONG: "N/A - AlwaysOn MCP package only" (causes validation failure!)
#     * ✅ CORRECT: "N/A"
#   - Option 2: Test Exception Reason
#     * Use this for non-pipeline changes that don't need Nitro V2 testing
#     * Provide a clear reason why testing is not applicable
#
# RECOMMENDATION: For non-Nitro-V2-workspace changes, use Option 2 with a clear reason
# instead of putting "N/A" in Option 1.

# Example with Option 2 (test exception - most common for non-pipeline changes):
$description = "## Why is this change being made?``n``nADO #6343210 - Adding InputMethod dimension to support CUUD analytics requirements.``n``n## What changed?``n``n- Added IDEASInputMethod.csv with dimension mappings``n- Created IDEASInputMethod.ts ScopeConnector``n- Updated DefaultSNDConfig.ts to include new dimension``n``n## How was the change tested?``n``nRan scaffolding test successfully.``n``n_For more information on the code review process, see the [Code Review Guidelines & Etiquette](https://aka.ms/codereviewguidelines)._``n``n_(Please, do not delete the below text)_``n``n# Attention Please``n``nPer ISO requirements, evidence of testing is necessary before checking in changes to the Nitro V2 workspace.``n``n## Option 2: Provide an Exception``n``n**Nitro V2 Test Exception Reason:** Documentation/configuration changes only - no pipeline code changes"

# Step 4: Create PR with the generated description
& "$scriptDir/create-pr.ps1" -Title "Add InputMethod dimension" -Description $description
```

---

## Basic Usage

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# Create branch and PR with LLM-generated description (use ``n for newlines)
& "$scriptDir/create-pr.ps1" -CreateBranch -FeatureName "add-inputmethod-dimension" `
    -Title "Add InputMethod dimension" `
    -Description "## Why?``n``nReason here.``n``n## What?``n``n- Change 1``n- Change 2"

# Simple PR (uses current branch)
& "$scriptDir/create-pr.ps1" -Title "Add InputMethod dimension" `
    -Description $description

# With work item link and reviewers
& "$scriptDir/create-pr.ps1" -Title "Fix pipeline issue" `
    -SourceBranch "u/alias/fix-pipeline-bug" `
    -WorkItemIds "6343210" `
    -Reviewers "alias1@microsoft.com,alias2@microsoft.com" `
    -Description $description

# Draft PR
& "$scriptDir/create-pr.ps1" -Title "WIP: New feature" -Draft `
    -Description "Work in progress - description will be updated"

# Update an existing PR's description
& "$scriptDir/create-pr.ps1" -UpdatePrId 4774563 `
    -Description $updatedDescription
```

---

## Parameters

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `-Title` | ✅* | - | PR title (*not required if using `-UpdatePrId`) |
| `-Description` | ✅ | - | **Complete PR description** generated by LLM based on `/docs/pull_request_template.md` |
| `-Org` | ❌ | `https://o365exchange.visualstudio.com` | Azure DevOps organization URL |
| `-Project` | ❌ | `O365 Core` | Project name: for PRs and code repos |
| `-Repository` | ❌ | `NitroUMDP` | Repository name |
| `-UpdatePrId` | ❌ | - | Update existing PR's description instead of creating new one |
| `-CreateBranch` | ❌ | false | Create new branch with format `u/<user>/<feature>` |
| `-FeatureName` | ❌* | - | Feature name for branch (*required if `-CreateBranch`) |
| `-SourceBranch` | ❌ | current branch | Source branch |
| `-TargetBranch` | ❌ | master | Target branch |
| `-Draft` | ❌ | false | Create as draft PR |
| `-AutoComplete` | ❌ | false | Enable auto-complete |
| `-Reviewers` | ❌ | - | Comma-separated reviewer emails |
| `-WorkItemIds` | ❌ | - | Comma-separated work item IDs to link |

---

## Reviewing PR Comments

Use the `get-pr-comments.ps1` script to review PR feedback, including AI code review comments.

### Basic Usage

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# Get active comments (default - includes system messages)
& "$scriptDir/get-pr-comments.ps1" -PrId 4774563 -Project "O365 Core"

# Get all comments (including resolved)
& "$scriptDir/get-pr-comments.ps1" -PrId 4774563 -Project "O365 Core" -Status all

# Exclude system messages
& "$scriptDir/get-pr-comments.ps1" -PrId 4774563 -Project "O365 Core" -IncludeSystem:$false
```

### Parameters

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `-PrId` | ✅ | - | Pull Request ID |
| `-Org` | ❌ | `https://o365exchange.visualstudio.com` | Azure DevOps organization URL |
| `-Project` | ❌ | `O365 Core` | Project name |
| `-Repository` | ❌ | `NitroUMDP` | Repository name |
| `-Status` | ❌ | `active` | Filter: `active`, `closed`, or `all` |
| `-IncludeSystem` | ❌ | `$true` | Include system-generated threads |

### Understanding AI Code Review Comments

The script parses MerlinBot (AI Code Review) comments and highlights:
- **Severity**: High (red), Medium (yellow), Low (gray)
- **Category**: Reliability, Readability, Security, Performance

### Workflow: Address PR Feedback

1. **Get comments**: Run `get-pr-comments.ps1` to see active feedback
2. **Fix issues**: Address high/medium severity issues first
3. **Push changes**: Commit and push fixes
4. **Re-check**: AI will re-review; run script again to see if issues resolved

---

## 🔧 Troubleshooting: PR Creation & Update Failures

### Common Failure Scenarios

#### 1. PR Created But Description is Empty/Truncated

**Root Cause**: Using `-Description` parameter directly instead of `-DescriptionFile`, or using `az repos pr update --description` which truncates multi-line content.

**Solution**:
```powershell
# Always save to file first
$desc | Out-File -FilePath ".tmp/pr-desc.md" -Encoding utf8
& "$scriptDir/create-pr.ps1" -UpdatePrId $prId -DescriptionFile ".tmp/pr-desc.md"
```

#### 2. PowerShell Parsing Errors with Here-Strings

**Root Cause**: Unicode characters (→ ← ⟶ ⟵) or special quotes (" " ' ') in `@"..."@` here-strings can cause PowerShell parsing failures.

**Solution**:
```powershell
# ❌ WRONG - may fail
$desc = @"
Timeline: MCP → dogfooding → production
"@

# ✅ CORRECT - use ASCII
$desc = @"
Timeline: MCP -> dogfooding -> production
"@
```

#### 3. Character Encoding Issues

**Root Cause**: Missing `-Encoding utf8` when writing description file.

**Solution**:
```powershell
# Always specify encoding explicitly
$desc | Out-File -FilePath ".tmp/pr-desc.md" -Encoding utf8
```

#### 4. Two-Step Creation Partial Failure

**Root Cause**: `create-pr.ps1` creates PR first, then updates description. If second step fails, PR exists but with wrong description.

**Solution**: Use `-UpdatePrId` to retry the description update:
```powershell
# PR 4774563 was created but description failed
& "$scriptDir/create-pr.ps1" -UpdatePrId 4774563 -DescriptionFile ".tmp/pr-desc.md"
```

### Best Practices Checklist

- [ ] **Always use `-DescriptionFile`** - Never pass description inline
- [ ] **Always use `-Encoding utf8`** - When writing description file  
- [ ] **Avoid Unicode arrows** - Use `->` instead of `→`
- [ ] **Save description to file first** - Then pass file path to script
- [ ] **Use `create-pr.ps1` script** - Never use `az repos pr update` directly
- [ ] **If creation fails, retry with `-UpdatePrId`** - Don't delete and recreate
