# Azure DevOps Field Reference

Complete reference of common work item fields and their API names.

---

## System Fields

| Display Name | Field Reference | Type | Description |
|--------------|-----------------|------|-------------|
| ID | `System.Id` | Integer | Unique work item identifier |
| Title | `System.Title` | String | Work item title |
| Description | `System.Description` | HTML | Detailed description |
| State | `System.State` | String | Current state |
| Reason | `System.Reason` | String | Reason for state change |
| Assigned To | `System.AssignedTo` | Identity | Person assigned |
| Created By | `System.CreatedBy` | Identity | Creator |
| Created Date | `System.CreatedDate` | DateTime | Creation timestamp |
| Changed By | `System.ChangedBy` | Identity | Last modifier |
| Changed Date | `System.ChangedDate` | DateTime | Last modified timestamp |
| Work Item Type | `System.WorkItemType` | String | Bug, Feature, etc. |
| Area Path | `System.AreaPath` | TreePath | Area hierarchy |
| Iteration Path | `System.IterationPath` | TreePath | Sprint/iteration |
| Tags | `System.Tags` | String | Semicolon-separated tags |
| History | `System.History` | History | Discussion/comments |
| Rev | `System.Rev` | Integer | Revision number |

---

## Common Fields (Microsoft.VSTS.Common)

| Display Name | Field Reference | Type | Values |
|--------------|-----------------|------|--------|
| Priority | `Microsoft.VSTS.Common.Priority` | Integer | 1, 2, 3, 4 |
| Severity | `Microsoft.VSTS.Common.Severity` | String | "1 - Critical", "2 - High", "3 - Medium", "4 - Low" |
| Activity | `Microsoft.VSTS.Common.Activity` | String | Development, Testing, etc. |
| Value Area | `Microsoft.VSTS.Common.ValueArea` | String | Business, Architectural |
| Risk | `Microsoft.VSTS.Common.Risk` | String | 1 - High, 2 - Medium, 3 - Low |
| Triage | `Microsoft.VSTS.Common.Triage` | String | Pending, Info Received, Triaged |
| Acceptance Criteria | `Microsoft.VSTS.Common.AcceptanceCriteria` | HTML | Acceptance criteria |
| Stack Rank | `Microsoft.VSTS.Common.StackRank` | Double | Stack ranking value |
| Closed By | `Microsoft.VSTS.Common.ClosedBy` | Identity | Person who closed |
| Closed Date | `Microsoft.VSTS.Common.ClosedDate` | DateTime | Closure timestamp |
| Resolved By | `Microsoft.VSTS.Common.ResolvedBy` | Identity | Person who resolved |
| Resolved Date | `Microsoft.VSTS.Common.ResolvedDate` | DateTime | Resolution timestamp |
| Resolved Reason | `Microsoft.VSTS.Common.ResolvedReason` | String | Reason for resolution |
| State Change Date | `Microsoft.VSTS.Common.StateChangeDate` | DateTime | Last state change |
| Activated By | `Microsoft.VSTS.Common.ActivatedBy` | Identity | Person who activated |
| Activated Date | `Microsoft.VSTS.Common.ActivatedDate` | DateTime | Activation timestamp |

---

## Scheduling Fields (Microsoft.VSTS.Scheduling)

| Display Name | Field Reference | Type |
|--------------|-----------------|------|
| Story Points | `Microsoft.VSTS.Scheduling.StoryPoints` | Double |
| Effort | `Microsoft.VSTS.Scheduling.Effort` | Double |
| Original Estimate | `Microsoft.VSTS.Scheduling.OriginalEstimate` | Double |
| Remaining Work | `Microsoft.VSTS.Scheduling.RemainingWork` | Double |
| Completed Work | `Microsoft.VSTS.Scheduling.CompletedWork` | Double |
| Start Date | `Microsoft.VSTS.Scheduling.StartDate` | DateTime |
| Finish Date | `Microsoft.VSTS.Scheduling.FinishDate` | DateTime |
| Due Date | `Microsoft.VSTS.Scheduling.DueDate` | DateTime |
| Target Date | `Microsoft.VSTS.Scheduling.TargetDate` | DateTime |

---

## Bug-Specific Fields (Microsoft.VSTS.TCM)

| Display Name | Field Reference | Type |
|--------------|-----------------|------|
| Repro Steps | `Microsoft.VSTS.TCM.ReproSteps` | HTML |
| System Info | `Microsoft.VSTS.TCM.SystemInfo` | HTML |
| Found In | `Microsoft.VSTS.Build.FoundIn` | String |
| Integration Build | `Microsoft.VSTS.Build.IntegrationBuild` | String |

---

## Build Fields (Microsoft.VSTS.Build)

| Display Name | Field Reference | Type |
|--------------|-----------------|------|
| Found In | `Microsoft.VSTS.Build.FoundIn` | String |
| Integration Build | `Microsoft.VSTS.Build.IntegrationBuild` | String |

---

## Work Item States by Type

### Bug States
| State | Description |
|-------|-------------|
| New | Newly created |
| Active | Being worked on |
| Resolved | Fix complete, pending verification |
| Closed | Verified and closed |

### User Story States
| State | Description |
|-------|-------------|
| New | Newly created |
| Active | Being worked on |
| Resolved | Implementation complete |
| Closed | Accepted |

### Task States
| State | Description |
|-------|-------------|
| New | Newly created |
| Active | In progress |
| Closed | Completed |

### Feature/Epic States
| State | Description |
|-------|-------------|
| New | Newly created |
| Active | Being worked on |
| Resolved | Complete |
| Closed | Verified complete |

---

## Using Fields in Azure CLI

> ⚠️ **Note**: For `System.Description` field updates, use `update-workitem.ps1 -DescriptionFile` instead of `az boards` command to avoid truncation issues with special characters.

### Single Field Update
```bash
az boards work-item update --id 12345 --fields "Microsoft.VSTS.Common.Priority=1"
```

### Multiple Fields
```bash
az boards work-item update --id 12345 --fields \
  "Microsoft.VSTS.Common.Priority=1" \
  "Microsoft.VSTS.Common.Severity=2 - High" \
  "System.Tags=urgent; critical"
```

### Getting Specific Fields
```bash
az boards work-item show --id 12345 \
  --fields "System.Title,System.State,Microsoft.VSTS.Common.Priority"
```

---

## Tips

1. **Field names are case-sensitive** in API calls
2. **Identity fields** return objects with `displayName`, `uniqueName`, etc.
3. **HTML fields** accept HTML content for rich formatting
4. **TreePath fields** use backslash: `Project\Area\SubArea`
5. **Tags** are semicolon-separated: `"tag1; tag2; tag3"`
