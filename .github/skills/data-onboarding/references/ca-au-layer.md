# Counted Action + Active User (CA+AU) Layer Reference

## Overview

The CA+AU (also called CAAU or Aggregation) layer aggregates action-level data into daily metrics:
- **CA (Counted Actions)**: Counts actions per user/tenant/day
- **AU (Active Usage)**: Calculates user-level metrics, active user counts

Both CA and AU pipelines are configured together in a single TypeScript config (`AggregationParameterConfig`).

---

## Prerequisites

Before creating a CAAU pipeline:

| Prerequisite | Status |
|--------------|--------|
| **AV pipeline exists** | Required - CAAU consumes AV output |
| **Privacy review** | Same as DA/AV layers |

> **Schema Flow:** CAAU's `schemaDefinition.inputSchema` = AV's `outputSchema`. No user input needed.

---

## FIRST ACTION: Interactive Information Gathering

### Prompt 1: Pipeline Identity

> "Let's create a CAAU (Counted Actions + Active Usage) pipeline.
>
> **Pipeline Identity:**
> - Dataset name? (e.g., `ExampleUsageDaily`)
> - What's the upstream AV view name? (for input interface)
>
> **Audience:**
> - `Commercial` or `Consumer`? (no Neutral for CAAU)
>
> **Pipeline Type:**
> - Is this a CAU (Combined CA+AU) pipeline? (default: true)"

### Prompt 2: Aggregation Options

> "Aggregation settings:
> 
> - Enable defragmentation? (default: true) - consolidates user IDs across devices
> - License model? `Subscription` or `Freemium` (default: Subscription)"

---

## File Structure

```
src/AlwaysOn/configs/{ProductName}/CAAU/
└── {DatasetName}_CAAU.ts    # CAAU pipeline (TypeScript config)
```

---

## Key Configuration Notes

- **schemaDefinition.inputSchema**: Required - copy from AV's `outputSchema`
- **inputDataInterface**: No `columns` field needed - framework auto-derives
- **schemaDiff pattern**:
  - `cauSchemaDiff.remove`: Columns to exclude from CA
  - `auViewSchemaDiff.remove`: Columns to exclude from AU view
  - `auActivityOutputSchemaDiff.add`: Columns to add to AU activity output

---

## Template

**Template file:** [templates/caau-pipeline-template.md](../templates/caau-pipeline-template.md) - Contains complete CAAU TypeScript template with all configuration options.

---

## Standard View Columns

### CA (Counted Actions) View

| Column | Type | Description |
|--------|------|-------------|
| `Date` | DateTime | Aggregation date |
| `UserId` | string | User identifier |
| `OMSTenantId` | string | Tenant ID |
| `Name` | string | Action name |
| `ActionCount` | long | Count of actions |
| `IsMsftInternal` | bool | Microsoft internal flag |
| `IsTestTenant` | bool | Test tenant flag |

### AU (Active Usage) View

| Column | Type | Description |
|--------|------|-------------|
| `Date` | DateTime | Aggregation date |
| `UserId` | string | User identifier |
| `OMSTenantId` | string | Tenant ID |
| `ActionCount` | long | Total actions |
| `Name` | string | Action name |
| `ClientTime` | DateTime | Client timestamp |
| `ProcessDate` | DateTime | Processing date |

---

## Testing CAAU Pipelines

### Quick Test

```powershell
cd sources/dev/NitroUMDP

# Generate SCOPE scripts
yarn compile
yarn package

# Submit test job (uses built-in test snippet)
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{Product}/CAAU/{Dataset}_CAAU.ts
```

### Verify CA View Data

After pipeline completes, query the CA view:

```kusto
// Check CA view output
{DatasetName}_CA_V1(StartDate, EndDate)
| take 100
| summarize count() by Name
```

### Verify AU View Data

```kusto
// Check AU view output  
{DatasetName}_AU_V1(StartDate, EndDate)
| take 100
| summarize Users = dcount(UserId) by bin(Date, 1d)
```

---

## E2E Testing with dev.ts

When creating DA→AV→CAAU pipelines together, use a `dev.ts` file for streamlined testing.

See **[nitro-test skill - test-file-templates.md](../../nitro-test/references/test-file-templates.md)** (Example 1: Builder-Based) for the test pattern.

```powershell
cd sources/dev/NitroUMDP
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{Product}/dev.ts
```

---

## Common Mistakes to Avoid

| Wrong | Correct |
|-------|---------|
| `audience: "Neutral"` | CAAU only supports `"Commercial"` or `"Consumer"` - Neutral will fail! |
| Wrong `inputDataInterface.name` | Check `exposeViews/` folder for the AV view name (e.g., `{DatasetName}Actions_V1`) |
| Missing `viewSettings.sla` | SLA is required - use format `"days.hours:minutes:seconds"` |
| Empty `scenarios` array without explicit `[]` | Must include `scenarios: []` even if empty |

---

## Next Steps

After CAAU layer is complete:
1. Verify CA and AU view outputs
2. Optionally create Outcome layer for KPI metrics - see [outcome-layer.md](outcome-layer.md)

---

## Related

- [da-layer-eventCopilot.md](da-layer-eventCopilot.md) - Data Acquisition layer for EventCopilot (Available)
- [da-layer-other.md](da-layer-other.md) - Data Acquisition layer for data source besides Aria or Otel (Available)
- [av-layer.md](av-layer.md) - Action View layer (Available)
- [outcome-layer.md](outcome-layer.md) - Usage Outcome layer (TODO)
