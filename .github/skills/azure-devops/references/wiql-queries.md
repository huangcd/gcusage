# WIQL Query Examples

Work Item Query Language (WIQL) is used to query Azure DevOps work items.

## Basic Syntax

```sql
SELECT [Field1], [Field2], ...
FROM WorkItems
WHERE [Condition1] AND [Condition2] ...
ORDER BY [Field] ASC|DESC
```

---

## Common Queries

### My Active Work Items

```sql
SELECT [System.Id], [System.Title], [System.State], [System.WorkItemType]
FROM WorkItems
WHERE [System.AssignedTo] = @Me
  AND [System.State] <> 'Closed'
ORDER BY [System.ChangedDate] DESC
```

### My Active Bugs

```sql
SELECT [System.Id], [System.Title], [System.State], [Microsoft.VSTS.Common.Priority]
FROM WorkItems
WHERE [System.WorkItemType] = 'Bug'
  AND [System.AssignedTo] = @Me
  AND [System.State] <> 'Closed'
  AND [System.State] <> 'Resolved'
ORDER BY [Microsoft.VSTS.Common.Priority] ASC
```

### Bugs in Current Sprint

```sql
SELECT [System.Id], [System.Title], [System.State], [System.AssignedTo]
FROM WorkItems
WHERE [System.WorkItemType] = 'Bug'
  AND [System.IterationPath] = @CurrentIteration
ORDER BY [Microsoft.VSTS.Common.Priority] ASC
```

### Items Modified Recently (Last 7 Days)

```sql
SELECT [System.Id], [System.Title], [System.State], [System.ChangedDate]
FROM WorkItems
WHERE [System.ChangedDate] >= @Today - 7
ORDER BY [System.ChangedDate] DESC
```

### Items by Tag

```sql
SELECT [System.Id], [System.Title], [System.State]
FROM WorkItems
WHERE [System.Tags] CONTAINS 'critical'
ORDER BY [System.CreatedDate] DESC
```

### High Priority Items

```sql
SELECT [System.Id], [System.Title], [System.State], [System.AssignedTo]
FROM WorkItems
WHERE [Microsoft.VSTS.Common.Priority] = 1
  AND [System.State] <> 'Closed'
ORDER BY [System.CreatedDate] ASC
```

### Unassigned Items in Project

```sql
SELECT [System.Id], [System.Title], [System.WorkItemType], [System.State]
FROM WorkItems
WHERE [System.AssignedTo] = ''
  AND [System.State] <> 'Closed'
ORDER BY [System.CreatedDate] DESC
```

### Items Created by Me

```sql
SELECT [System.Id], [System.Title], [System.State], [System.CreatedDate]
FROM WorkItems
WHERE [System.CreatedBy] = @Me
ORDER BY [System.CreatedDate] DESC
```

### User Stories Without Tasks

```sql
SELECT [System.Id], [System.Title], [System.State]
FROM WorkItemLinks
WHERE [Source].[System.WorkItemType] = 'User Story'
  AND [Source].[System.State] <> 'Closed'
  AND [System.Links.LinkType] = 'System.LinkTypes.Hierarchy-Forward'
  AND [Target].[System.WorkItemType] = 'Task'
MODE (DoesNotContain)
```

---

## Operators Reference

### Comparison Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `=` | Equals | `[System.State] = 'Active'` |
| `<>` | Not equals | `[System.State] <> 'Closed'` |
| `>` | Greater than | `[Microsoft.VSTS.Common.Priority] > 2` |
| `<` | Less than | `[System.CreatedDate] < @Today` |
| `>=` | Greater or equal | `[System.ChangedDate] >= @Today - 7` |
| `<=` | Less or equal | `[Microsoft.VSTS.Scheduling.StoryPoints] <= 5` |

### String Operators

| Operator | Description | Example |
|----------|-------------|---------|
| `CONTAINS` | Contains substring | `[System.Title] CONTAINS 'login'` |
| `CONTAINS WORDS` | Contains any word | `[System.Title] CONTAINS WORDS 'login error'` |
| `UNDER` | Under hierarchy | `[System.AreaPath] UNDER 'Project\Team'` |
| `IN` | In list | `[System.State] IN ('Active', 'New')` |

### Logical Operators

| Operator | Description |
|----------|-------------|
| `AND` | Both conditions must be true |
| `OR` | Either condition can be true |
| `NOT` | Negates condition |
| `EVER` | Field ever had value |

---

## Macros Reference

| Macro | Description |
|-------|-------------|
| `@Me` | Current user |
| `@Today` | Today's date |
| `@CurrentIteration` | Current sprint iteration |
| `@Project` | Current project |
| `@TeamAreas` | Team's area paths |
| `@StartOfDay` | Start of current day |
| `@StartOfWeek` | Start of current week |
| `@StartOfMonth` | Start of current month |

### Date Arithmetic

```sql
-- Items from last 7 days
[System.ChangedDate] >= @Today - 7

-- Items from last month
[System.CreatedDate] >= @StartOfMonth

-- Items due this week
[Microsoft.VSTS.Scheduling.DueDate] <= @Today + 7
```

---

## Tips

1. **Field names are case-sensitive** - Use exact field reference names
2. **Quote string values** - Always use single quotes: `'Active'`
3. **Use macros for dates** - More reliable than hardcoded dates
4. **Limit results** - Add `ORDER BY` and handle pagination for large results
5. **Test in ADO first** - Use the web Query Editor to test queries before scripting
