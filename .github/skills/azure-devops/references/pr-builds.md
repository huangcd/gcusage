# PR Build Failure Handling

## Overview

Use the `handle-pr-builds.ps1` script to check build status, diagnose failures, and re-queue builds.

**Script location**: `.github/skills/azure-devops/scripts/handle-pr-builds.ps1`

---

## Workflow

1. **Check & Diagnose**: Run `handle-pr-builds.ps1` to see build status and failure diagnosis
2. **Fix Issues**: Use GitHub Copilot to fix the issues based on the diagnosis output
3. **Push Changes**: Commit and push your fixes
4. **Requeue**: Run `handle-pr-builds.ps1 -Requeue` to restart failed builds

---

## Basic Usage

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# Check builds and diagnose failures for current branch's PR
& "$scriptDir/handle-pr-builds.ps1"

# Check builds for specific PR
& "$scriptDir/handle-pr-builds.ps1" -PrId 4774783

# Re-queue failed builds (after fixing issues)
& "$scriptDir/handle-pr-builds.ps1" -Requeue

# Get diagnosis as JSON (for programmatic use)
& "$scriptDir/handle-pr-builds.ps1" -OutputJson

# Show all policy evaluations (not just builds)
& "$scriptDir/handle-pr-builds.ps1" -ShowAll
```

---

## Parameters

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `-PrId` | ❌ | - | Pull Request ID (uses current branch if not specified) |
| `-SourceBranch` | ❌ | current branch | Source branch to find PR |
| `-Org` | ❌ | `https://o365exchange.visualstudio.com` | Azure DevOps organization URL |
| `-Project` | ❌ | `O365 Core` | Project name |
| `-Repository` | ❌ | `NitroUMDP` | Repository name |
| `-Requeue` | ❌ | false | Re-queue all failed build policies (use after fixing issues) |
| `-OutputJson` | ❌ | false | Output diagnosis as JSON for AI/programmatic consumption |
| `-ShowAll` | ❌ | false | Show all policies, not just builds |

---

## Common Build Failures

### Test Deployment ID Validation Error

```
##[error]Validation failed: Invalid request. Test deployment ID list in request contains invalid GUIDs.
```

**Cause**: PR description contains invalid Test Deployment IDs in the "Attention Please" section.

**Fix**: 
1. Update PR description to use **Option 2** (Test Exception) instead of Option 1
2. Remove any placeholder values like `N/A`, `deploy-123`, or invalid GUIDs from Option 1
3. Re-queue the failed build: `& "$scriptDir/handle-pr-builds.ps1" -Requeue`

**Correct PR description format** (for non-workspace changes):
```markdown
# Attention Please

Per ISO requirements, evidence of testing is necessary before checking in changes to the Nitro V2 workspace.

## Option 2: Provide an Exception

**Nitro V2 Test Exception Reason:** [Your reason here - e.g., "Documentation changes only"]
```

**NEVER include** in PR description:
- `**Nitro V2 Test Deployment IDs:** N/A`
- `**Nitro V2 Test Deployment IDs:** deploy-123`
- Any non-GUID values in Test Deployment IDs field

---

## Workflow: Fix Failed Build

1. **Check & Diagnose**: `& "$scriptDir/handle-pr-builds.ps1"`
   - Script will show build status and diagnosis for any failures
   - Each failure includes: Type, Category, Description, and Fix Suggestion
2. **Fix the issue**:
   - For `pr-description` category: Update PR description based on suggestion
   - For `code` category: Fix code errors and push
   - For `infrastructure` category: Just re-queue (transient issue)
3. **Push changes**: If you made code/file changes, commit and push
4. **Re-queue build**: `& "$scriptDir/handle-pr-builds.ps1" -Requeue`
5. **Verify**: Run check again to confirm build is queued/running

---

## Diagnosis Categories

| Category | Description | Fix Approach |
|----------|-------------|-------------|
| `pr-description` | PR description format issues | Update PR description |
| `code` | Compilation or syntax errors | Fix code and push |
| `test` | Unit test failures | Fix tests or update expectations |
| `infrastructure` | Transient issues (timeout, agent) | Just re-queue |
