# Review File Template

Output this file at `.tmp/unmatched-review-{YYYY-MM-DD}.md` before making any CSV edits.

---

## File Structure

```markdown
# Unmatched Dimension Review — {YYYY-MM-DD}

## Summary

| # | Dimension | ICM | Type | Unmatched Count | Proposed Action |
|---|-----------|-----|------|-----------------|-----------------|
| 1 | FeatureActionType | 743924632 | Legacy/Single | 1 | ⏳ PM email (Group A) |
| 2 | DeploymentRing | 746675592 | Standard | 1 (empty) | ✅ Auto → Unknown |
| 3 | AppPlatform | 741261046 | Legacy/Multi | 4 | ✅ Self-lookup resolved |
| ... | | | | | |

Legend: ✅ = self-resolvable (will edit CSV directly), ⏳ = needs PM reply, ❌ = skip/investigate

---

## Dimension Details

### 1. {DimensionName} (ICM {id})

**Type:** Legacy / Standard
**ClickHouse Table:** `snd_alert_{name}`
**Alert Date:** {date}
**CSV File:** `{path_to_csv}`

#### Unmatched Values

| # | {RawColumn(s)} | ActionCount | UserCount | Proposed Standard Value | Action |
|---|----------------|-------------|-----------|------------------------|--------|
| 1 | {raw_value}    | 47,366      | 31,554    | _{to be determined}_   | ⏳ PM  |
| 2 | (empty)        | 0           | 0         | Unknown                | ✅ Auto |

#### Proposed CSV Rows (for ✅ auto-resolved only)

Tab-separated, ready to append to CSV after confirmation:

```tsv
{hash_key}	{raw_col1}	{raw_col2}	...	{dim_key}	{standard_value}
```

#### PM Email Draft (for ⏳ PM-needed only)

> **To:** {recipients}
> **Cc:** {cc}
> **Subject:** [{DimensionName}][{date}] Need help to assign standard dimension values
>
> Hi {PM_Name},
>
> We found {count} unmatched {DimensionName} values from {date} data.
> Please assign the standard values and reply.
>
> | # | {RawColumn(s)} | ActionCount | UserCount | Standard{DimensionName} (please fill) |
> |---|---|---|---|---|
> | 1 | {value} | {count} | {users} | |

---

### 2. {Next Dimension}...

(repeat for each dimension)
```

---

## Auto-Resolution Rules

These values can be resolved without PM input:

| Condition | Standard Value | Key |
|-----------|---------------|-----|
| Raw value = "Unknown" | Unknown | -1 |
| Group B self-lookup confident match | Reuse existing pattern | Compute via MCP |

## Stop Point

After generating the review file, the agent MUST stop and tell the user:

> "Review file generated at `.tmp/unmatched-review-{date}.md`. Please review the proposed actions:
> - ✅ items will update CSVs directly
> - ⏳ items need PM emails (drafts included in the file)
> - ❌ items will be skipped
>
> Confirm to proceed, or edit the review file to adjust mappings."
