# PR Thread Operations Reference

Detailed documentation for replying to and resolving PR comment threads using Azure DevOps REST API.

## Overview

Azure DevOps PR threads require REST API calls for:
- Adding reply comments to existing threads
- Updating thread status (fixed, closed, wontFix)

**⚠️ Important**: The `az repos pr thread update` command does NOT support adding replies. You must use `az devops invoke` with the REST API.

## REST API Endpoints

### Add Reply Comment

**Endpoint**: `pullRequestThreadComments` (POST)

```powershell
az devops invoke `
    --area git --resource pullRequestThreadComments `
    --route-parameters project="<PROJECT>" repositoryId="<REPO>" pullRequestId=<PR_ID> threadId=<THREAD_ID> `
    --org <ORG_URL> --http-method POST --in-file <JSON_FILE> -o none
```

**JSON Body**:
```json
{
    "content": "Your reply message here",
    "parentCommentId": 1
}
```

### Update Thread Status

**Endpoint**: `pullRequestThreads` (PATCH)

```powershell
az devops invoke `
    --area git --resource pullRequestThreads `
    --route-parameters project="<PROJECT>" repositoryId="<REPO>" pullRequestId=<PR_ID> threadId=<THREAD_ID> `
    --org <ORG_URL> --http-method PATCH --in-file <JSON_FILE> -o none
```

**JSON Body**:
```json
{
    "status": "fixed"
}
```

## Thread Status Values

| Status | When to Use |
|--------|-------------|
| `fixed` | Code change was made to address the issue |
| `closed` | No change needed - resolved via discussion/explanation |
| `wontFix` | Acknowledged but intentionally not addressing |
| `active` | Reopen a previously resolved thread |
| `byDesign` | Working as intended, no change needed |
| `pending` | Waiting for additional information |

## Complete Example: Single Thread

```powershell
$prId = 4809726
$threadId = 50769356
$org = "https://o365exchange.visualstudio.com"
$project = "O365 Core"
$repo = "NitroUMDP"

# Step 1: Create comment JSON file
$reply = "Fixed in commit abc123: Added null check and path normalization."
$commentFile = "$env:TEMP\comment_$threadId.json"
@"
{
    "content": "$reply",
    "parentCommentId": 1
}
"@ | Out-File $commentFile -Encoding utf8 -Force

# Step 2: Add reply
az devops invoke `
    --area git --resource pullRequestThreadComments `
    --route-parameters project="$project" repositoryId="$repo" pullRequestId=$prId threadId=$threadId `
    --org $org --http-method POST --in-file $commentFile -o none

# Step 3: Create status JSON file
$statusFile = "$env:TEMP\status_$threadId.json"
'{"status":"fixed"}' | Out-File $statusFile -Encoding utf8 -Force

# Step 4: Update status
az devops invoke `
    --area git --resource pullRequestThreads `
    --route-parameters project="$project" repositoryId="$repo" pullRequestId=$prId threadId=$threadId `
    --org $org --http-method PATCH --in-file $statusFile -o none
```

## Querying Threads

### Get All Threads for a PR

```powershell
$json = az devops invoke `
    --area git --resource pullRequestThreads `
    --route-parameters project="O365 Core" repositoryId="NitroUMDP" pullRequestId=$prId `
    --org "https://o365exchange.visualstudio.com" -o json

$threads = ($json | ConvertFrom-Json).value
```

### Filter by Author (e.g., MerlinBot)

```powershell
$merlinThreads = $threads | Where-Object { 
    $_.comments[0].author.displayName -like "*Merlin*" 
}
```

### Filter by Status

```powershell
$activeThreads = $threads | Where-Object { $_.status -eq "active" }
$fixedThreads = $threads | Where-Object { $_.status -eq "fixed" }
```

### Get Thread Summary

```powershell
$threads | Select-Object id, status | Format-Table
```

## MerlinBot/AI Code Review Categories

| Severity | Category | Typical Action |
|----------|----------|----------------|
| **High** | Security, Correctness | Should be addressed with code changes |
| **Medium** | Reliability, Performance, Concurrency | Evaluate case-by-case |
| **Low** | Readability, Style | Nice-to-have improvements |

## Common Issues

### Issue: Reply Not Appearing

**Cause**: `parentCommentId` is incorrect or missing.

**Solution**: Always use `"parentCommentId": 1` to reply to the first (root) comment.

### Issue: Status Update Fails

**Cause**: Invalid status value or thread already in that status.

**Solution**: Use exact status values: `fixed`, `closed`, `wontFix`, `active`, `byDesign`, `pending`.

### Issue: Permission Denied

**Cause**: Insufficient permissions on the repository.

**Solution**: Verify you have "Contribute to pull requests" permission.

### Issue: File Encoding Problems

**Cause**: JSON file not UTF-8 encoded.

**Solution**: Always use `-Encoding utf8` when writing files:
```powershell
$json | Out-File $file -Encoding utf8 -Force
```

## See Also

- [resolve-pr-threads.ps1](../scripts/resolve-pr-threads.ps1) - Script for automated thread resolution
- [get-pr-comments.ps1](../scripts/get-pr-comments.ps1) - Script for fetching PR comments
