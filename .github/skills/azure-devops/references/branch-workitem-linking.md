# Branch Linking and Follow-up ADO Creation

## Overview

Use the `update-workitem.ps1` and `create-workitem.ps1` scripts to link work items to repository branches.

---

## Linking Work Items to Branches

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# Link to master branch (default repository: NitroUMDP, default project: O365 Core)
& "$scriptDir/update-workitem.ps1" -Id 6811290 -LinkBranch "master"

# Link to a feature branch
& "$scriptDir/update-workitem.ps1" -Id 6811290 -LinkBranch "u/alias/feature-name"

# Link to a branch in a different repository
& "$scriptDir/update-workitem.ps1" -Id 6811290 -LinkBranch "master" -LinkRepository "OtherRepo" -LinkProject "OtherProject"

# Combine with other updates
& "$scriptDir/update-workitem.ps1" -Id 6811290 -State "Active" -LinkBranch "u/alias/feature"
```

### Parameters for Branch Linking

| Parameter | Required | Default | Description |
|-----------|----------|---------|-------------|
| `-LinkBranch` | ❌ | - | Branch name to link (e.g., `master`, `u/alias/feature`) |
| `-LinkRepository` | ❌ | `NitroUMDP` | Repository name containing the branch |
| `-LinkProject` | ❌ | `O365 Core` | Project containing the repository |

---

## Creating Follow-up ADOs with Branch Links

When creating work items that need to be linked to a repository (e.g., for GitHub Copilot to process), use the `-LinkBranch`, `-LinkRepository`, and `-LinkProject` parameters.

### One-Step Creation with Branch Link

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# Create work item AND link to PLSInterfaces repo in one command
& "$scriptDir/create-workitem.ps1" -Type "Task" `
    -Title "Publish IDEASMockupDimension dimension contract to PLSInterfaces" `
    -Description "<h2>Overview</h2><p>Update PLSInterfaces repo.</p>" `
    -AreaPath "IDEAs\Intelligence Platform\Decision Engine\TechExcellence" `
    -Tags "NitroHelix;Dimension;PLSInterfaces" `
    -LinkBranch "master" `
    -LinkRepository "PLSInterfaces" `
    -LinkProject "O365 Core"
```

Branch linking parameters: `-LinkBranch`, `-LinkRepository` (default: NitroUMDP), `-LinkProject` (default: O365 Core)

---

## Example: PLSInterfaces Follow-up ADO

This is a common pattern after creating a new dimension - create a follow-up task for GitHub Copilot to update PLSInterfaces:

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# HTML description - use single line or here-string
$htmlDesc = "<h2>Overview</h2><p>Update PLSInterfaces repo to publish dimension contract for IDEASMockupDimension.</p><h2>Context</h2><ul><li><strong>Parent ADO:</strong> <a href='https://o365exchange.visualstudio.com/IDEAs/_workitems/edit/6808050'>6808050</a></li><li><strong>NitroUMDP PR:</strong> <a href='https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP/pullrequest/4774854'>PR #4774854</a></li></ul><h2>Next Steps</h2><ol><li>Wait for NitroUMDP PR to be merged and deployed</li><li>Assign this ADO to GitHub Copilot</li></ol><h2>Acceptance Criteria</h2><ul><li>Dim_IDEASMockupDimension_v1 class added</li><li>Partitions set to ROW and EUDB</li><li>Tests pass</li></ul>"

# Create work item with branch link in one step
$wi = & "$scriptDir/create-workitem.ps1" -Type "Task" `
    -Title "Publish IDEASMockupDimension dimension contract to PLSInterfaces" `
    -Description $htmlDesc `
    -AreaPath "IDEAs\Intelligence Platform\Decision Engine\TechExcellence" `
    -Tags "NitroHelix;Dimension;PLSInterfaces" `
    -LinkBranch "master" `
    -LinkRepository "PLSInterfaces" `
    -LinkProject "O365 Core"

Write-Host "Created ADO #$($wi.id)"

# Later, after PR is merged and deployed, assign to GitHub Copilot:
# & "$scriptDir/update-workitem.ps1" -Id $wi.id -AssignedTo "GitHub Copilot <GitHubCopilot@stx08.onmicrosoft.com>"
```

---

## ⚠️ Tips for HTML Descriptions

**Avoid multi-line here-strings in interactive terminals** - they can cause issues. Instead:

1. **Use single-line HTML**: Compress HTML into a single line
2. **Use `-replace` for readability**: Build description programmatically

```powershell
# Option 1: Single line (recommended for scripts)
$htmlDesc = "<h2>Overview</h2><p>Description here.</p><ul><li>Item 1</li><li>Item 2</li></ul>"

# Option 2: Build programmatically
$htmlDesc = @(
    "<h2>Overview</h2>",
    "<p>Description here.</p>",
    "<ul><li>Item 1</li><li>Item 2</li></ul>"
) -join ""
```

---

## Error Handling for Branch Links

| Error | Cause | Solution |
|-------|-------|----------|
| `RelationAlreadyExistsException` | Branch link already exists | Safe to ignore - link is already present |
| `TF401019` | Work item not found | Verify work item ID and project |
| `VS403500` | No permission | Verify user has access to project |
