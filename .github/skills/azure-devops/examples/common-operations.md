# Common Azure DevOps Operations

End-to-end examples for typical Azure DevOps workflows.

---

## Example 1: Create and Track a Bug

### Step 1: Create the Bug

```powershell
# Using the script
.\scripts\create-workitem.ps1 `
  -Type "Bug" `
  -Title "Login fails with special characters in password" `
  -Description "<div><b>Repro Steps:</b><ol><li>Enter username</li><li>Enter password with special chars (!@#$)</li><li>Click login</li></ol><b>Expected:</b> Login succeeds<br><b>Actual:</b> Error 500</div>" `
  -Priority 1 `
  -Severity "2 - High" `
  -AssignedTo "developer@company.com"
```

Or using Azure CLI directly:
```bash
az boards work-item create \
  --type "Bug" \
  --title "Login fails with special characters in password" \
  --fields "Microsoft.VSTS.Common.Priority=1" "Microsoft.VSTS.Common.Severity=2 - High"
```

### Step 2: Update Status as Work Progresses

```powershell
# Start working on the bug
.\scripts\update-workitem.ps1 -Id 12345 -State "Active"

# Add a comment about progress
.\scripts\update-workitem.ps1 -Id 12345 -Comment "Root cause identified: password encoding issue"

# Mark as resolved
.\scripts\update-workitem.ps1 -Id 12345 -State "Resolved" -Comment "Fixed in commit abc123"
```

### Step 3: Close After Verification

```powershell
.\scripts\update-workitem.ps1 -Id 12345 -State "Closed" -Comment "Verified fix in test environment"
```

---

## Example 2: Daily Standup - Check My Items

### Get All My Active Items

```powershell
.\scripts\query-workitems.ps1 -AssignedToMe
```

### Get My Active Bugs Only

```powershell
.\scripts\query-workitems.ps1 -MyActiveBugs
```

### Get Items I Changed Recently

```powershell
.\scripts\query-workitems.ps1 -RecentlyChanged 3 -AssignedToMe
```

---

## Example 3: Sprint Planning - Query Backlog

### Get All Unassigned Items

```powershell
.\scripts\query-workitems.ps1 -Wiql "SELECT [System.Id], [System.Title], [System.WorkItemType], [Microsoft.VSTS.Common.Priority] FROM WorkItems WHERE [System.AssignedTo] = '' AND [System.State] <> 'Closed' ORDER BY [Microsoft.VSTS.Common.Priority] ASC"
```

### Get High Priority Items

```powershell
.\scripts\query-workitems.ps1 -Wiql "SELECT [System.Id], [System.Title], [System.AssignedTo] FROM WorkItems WHERE [Microsoft.VSTS.Common.Priority] = 1 AND [System.State] <> 'Closed'"
```

### Get Items by Tag

```powershell
.\scripts\query-workitems.ps1 -Tag "sprint-42"
```

---

## Example 4: Get Work Item Details with Attachments

### View Work Item Details

```powershell
.\scripts\get-workitem.ps1 -Id 12345
```

### List Attachments

```powershell
.\scripts\download-attachment.ps1 -Id 12345 -ListOnly
```

### Download All Attachments

```powershell
.\scripts\download-attachment.ps1 -Id 12345 -OutputDir "C:\Downloads\Bug12345"
```

### Download Specific File

```powershell
.\scripts\download-attachment.ps1 -Id 12345 -FileName "requirements.docx"
```

---

## Example 5: Bulk Operations

### Create Multiple Related Tasks

```powershell
$userStoryId = 12345
$tasks = @(
    "Design database schema",
    "Implement API endpoints",
    "Write unit tests",
    "Update documentation"
)

foreach ($task in $tasks) {
    .\scripts\create-workitem.ps1 -Type "Task" -Title $task
    # Note: To link to parent, use Azure CLI relation commands after creation
}
```

### Update Multiple Items

```powershell
$itemIds = @(12345, 12346, 12347)

foreach ($id in $itemIds) {
    .\scripts\update-workitem.ps1 -Id $id -Tags "sprint-42; reviewed"
}
```

---

## Example 6: Integration with Git Workflow

### Link Work Item to Commit

When committing, reference the work item in your commit message:
```bash
git commit -m "Fix login encoding issue #12345"
```

### Query Items for Release Notes

```powershell
# Get all items closed in current iteration
.\scripts\query-workitems.ps1 -Wiql "SELECT [System.Id], [System.Title], [System.WorkItemType] FROM WorkItems WHERE [System.State] = 'Closed' AND [System.IterationPath] = @CurrentIteration ORDER BY [System.WorkItemType] ASC"
```

---

## Example 7: Triage Workflow

### Step 1: Find New Unassigned Bugs

```powershell
.\scripts\query-workitems.ps1 -Wiql "SELECT [System.Id], [System.Title], [Microsoft.VSTS.Common.Severity] FROM WorkItems WHERE [System.WorkItemType] = 'Bug' AND [System.State] = 'New' AND [System.AssignedTo] = '' ORDER BY [Microsoft.VSTS.Common.Severity] ASC"
```

### Step 2: Triage and Assign

```powershell
# Set priority and assign
.\scripts\update-workitem.ps1 -Id 12345 `
  -Priority 2 `
  -AssignedTo "developer@company.com" `
  -Comment "Triaged: Affecting 5% of users. Assigning to backend team."
```

### Step 3: Request More Info

```powershell
.\scripts\update-workitem.ps1 -Id 12345 `
  -State "New" `
  -Comment "Need more information: Please provide browser version and console logs."
```

---

## Tips

1. **Set defaults** to avoid repeating org/project:
   ```bash
   az devops configure --defaults organization=https://dev.azure.com/myorg project=myproject
   ```

2. **Use JSON output** for scripting:
   ```bash
   az boards work-item show --id 12345 -o json | jq '.fields["System.Title"]'
   ```

3. **Batch operations** - Process query results in a loop for bulk updates

4. **Error handling** - Check `$LASTEXITCODE` after Azure CLI commands

5. **Authentication** - Use `az login` for interactive, or service principal for CI/CD
