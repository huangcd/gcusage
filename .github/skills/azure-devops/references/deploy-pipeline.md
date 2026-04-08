# Deploy Pipeline Reference

## Key Pipelines

| Pipeline | ID | Purpose | URL |
|----------|-----|---------|-----|
| NitroUMDP_OneBranch_Deploy | 46974 | Deploy NitroUMDP to production | [Link](https://o365exchange.visualstudio.com/O365%20Core/_build?definitionId=46974) |

---

## Trigger Deploy Pipeline

```powershell
# Trigger NitroUMDP deployment to production
az pipelines run --id 46974 --org https://o365exchange.visualstudio.com --project "O365 Core"
```

---

## Troubleshoot Deploy Pipeline Failures

When a deploy pipeline fails, follow this diagnostic process:

### Step 1: Check Pipeline Status

```powershell
# Get pipeline run status
az pipelines runs show --id <BUILD_ID> --org https://o365exchange.visualstudio.com --project "O365 Core" -o json | ConvertFrom-Json | Select-Object id, buildNumber, status, result
```

### Step 2: Find Failed Tasks

```powershell
# Get failed stages/tasks
az devops invoke --area build --resource timeline --route-parameters project="O365 Core" buildId=<BUILD_ID> --org https://o365exchange.visualstudio.com -o json 2>$null | ConvertFrom-Json | Select-Object -ExpandProperty records | Where-Object { $_.result -eq "failed" } | Select-Object name, result, errorCount | Format-Table -AutoSize
```

### Step 3: Get Detailed Error Message

```powershell
# Get error details for a specific task (e.g., LbApprovalRequestTask)
az devops invoke --area build --resource timeline --route-parameters project="O365 Core" buildId=<BUILD_ID> --org https://o365exchange.visualstudio.com -o json 2>$null | ConvertFrom-Json | Select-Object -ExpandProperty records | Where-Object { $_.name -like "*LbApprovalRequestTask*" } | ConvertTo-Json -Depth 5
```

### Step 4: Compare with Successful Runs

```powershell
# List recent runs to find successful ones
az pipelines runs list --pipeline-ids 46974 --org https://o365exchange.visualstudio.com --project "O365 Core" --top 10 -o json | ConvertFrom-Json | Select-Object id, buildNumber, result, @{n='requestedBy';e={$_.requestedBy.displayName}} | Format-Table -AutoSize
```

---

## Common Deploy Pipeline Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `IneligibleDeploymentUserException` | User not authorized to deploy | Ask someone with deploy permissions (e.g., Ziqiang Wu, Gary Cooke, Hao Li) to trigger the deploy |
| `LockBoxApprovalReq failed` | LockBox approval not granted | Check if you have deployment eligibility, or request from authorized team members |
