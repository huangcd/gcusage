# Action View (AV) Layer Reference

## Overview

The Action View (AV) layer transforms DA output into clean, standardized action-level data:
- Filters test users and invalid actions
- Applies data quality rules
- Joins with standard dimensions (SND)
- Produces views for downstream aggregation (CA+AU)

---

## Prerequisites

Before creating an AV pipeline:

| Prerequisite | Status |
|--------------|--------|
| **DA pipeline exists** | Required - AV consumes DA output |
| **Privacy review** | Same as DA layer |

> **Schema Flow:** AV's `schemaDefinition.inputSchema` = DA's `outputSchema`. No user input needed.

---

## FIRST ACTION: Interactive Information Gathering

### Prompt 1: Pipeline Identity

> "Let's create an AV (Action View) pipeline.
>
> **Pipeline Identity:**
> - Dataset name? (e.g., `ExampleUsageDaily`)
> - What's the upstream DA pipeline/view name? (for input interface)
>
> **Source Data Audience:**  **MUST confirm with user**
> - Does your source data contain:
>   1. **Commercial & Consumer mixed** → AV audience = `Neutral`, downstream CA/AU/Outcome generates **TWO pipelines** (Commercial + Consumer)
>   2. **Only Commercial** → AV audience = `Commercial`, downstream CA/AU/Outcome = `Commercial` only
>   3. **Only Consumer** → AV audience = `Consumer`, downstream = `Consumer` only
>
> **Copilot Pipeline?**
> - Is this a Copilot-related pipeline? (affects schema and processing)"

### Prompt 2: Configuration Options

> "Optional settings (press Enter to use defaults):
>
> - Custom mapper script name? (default: auto-generated)"

---

## File Structure

```
src/AlwaysOn/configs/{ProductName}/AV/
├── {DatasetName}_AV.ts              # AV pipeline (TypeScript config)
└── {DatasetName}_AV_Script.ts       # Optional: Custom mapper script
```

---

## Key Configuration Notes

- **schemaDefinition.inputSchema**: Required - copy from DA's `outputSchema`
- **inputDataInterface.columns**: NOT needed - framework auto-derives
- **viewSchema/activitySchema**: Auto-computed by framework
- **Column renaming** (e.g., TIMESTAMP→Time): use `customColumns` for non-standard columns + `activitySchemaDiff`/`viewSchemaDiff` with `add`/`remove`

---

## Template

**Template file:** [templates/av-pipeline-template.md](../templates/av-pipeline-template.md) - Contains complete AV TypeScript template with all configuration options.

---

## Common Schema Columns

Standard columns for AV pipelines:

| Column | Type | Privacy | Description |
|--------|------|---------|-------------|
| `Time` | DateTime | None | Action timestamp |
| `UserId` | string | EUPI | User identifier |
| `UserIdSpace` | string | None | User ID space |
| `Name` | string | None | Action name |
| `Application` | string | None | Application name |
| `OMSTenantId` | string | OII | Tenant identifier |
| `TelemetrySource` | string | None | Data source identifier |
| `Platform` | string | None | Platform (Win32, Web, etc.) |
| `AppVersion` | string | None | Application version |

---

## Testing AV Pipelines

### Quick Test

```powershell
cd sources/dev/NitroUMDP

# Generate and deploy
yarn compile
yarn package

# Test with specific dates
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{Product}/AV/{Dataset}_AV.ts
```

### Validate Output

After pipeline runs, query the view to verify:

```powershell
# Use AlwaysOn MCP tools
mcp_alwayson-mcp_kusto_query "SELECT TOP 10 * FROM {ViewName}"
```

---

## Common Mistakes to Avoid

| Wrong | Correct |
|-------|---------|
| Adding `enableFunnel: true` | This property doesn't exist in `ActionViewParameterConfig` |
| Wrong Script mapper function name | `mapperName` must match the exported function name exactly |
| Missing `filePath: __filename` | Required when using Script mode |
| Using `.select()` in Script mapper | Just return the transform result, framework handles column selection |

---

## Next Steps

After AV layer is complete:
1. Verify output schema matches CA+AU expectations
2. Create CAAU layer pipeline - see [ca-au-layer.md](ca-au-layer.md)

---

## Related
- [da-layer-eventCopilot.md](da-layer-eventCopilot.md) - Data Acquisition layer for EventCopilot (Available)
- [da-layer-other.md](da-layer-other.md) - Data Acquisition layer for data source besides Aria or Otel (Available)
- [ca-au-layer.md](ca-au-layer.md) - Counted Action + Active User layer (Available)
