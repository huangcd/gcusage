# ESA Update Examples

Reference examples for the `esa-update` skill. These show how External Source Constraints
from `agile-metric-dependency-tracing` map to ESA markdown and JSON schema output.

---

## Example 1: Full Constraint-to-ESA Transformation

### Input: External Source Constraints

```markdown
## External Source Constraints for IsUserAction Metric

### FeatureUsageView

#### Field: `ActionList[].EventType`

| Property | Value |
|----------|-------|
| **Type** | String |
| **Description** | Event type identifier within actions |
| **Expected Values** | `"ItemRendered"`, `"ItemClicked"`, `"ItemDismissed"` |
| **Value Patterns** | None |
| **Consumed By** | `IsUserAction`, `ActionCategory` |

**Constraint Details:**
- Value `"ItemRendered"` → `IsUserAction = true`, `ActionCategory = "Render"`
- Value `"ItemClicked"` → `IsUserAction = true`, `ActionCategory = "Click"`
- Value `"ItemDismissed"` → `IsUserAction = false`, `ActionCategory = "Dismissal"`

#### Field: `ProductInformation.EntryPoint`

| Property | Value |
|----------|-------|
| **Type** | String |
| **Description** | Entry point identifier for the product surface |
| **Expected Values** | `"FeatureA_Action1"`, `"FeatureA_Action2"`, `"FeatureA_Action3"` |
| **Value Patterns** | `"FeatureA_*"` |
| **Consumed By** | `IsFeatureASurface`, `EntryPointCategory` |

**Constraint Details:**
- Pattern `"FeatureA_*"` → `IsFeatureASurface = true`
```

### Output: ESA Markdown "Telemetry to be Emitted"

```markdown
## Section 1: Feature A Usage Tracking

The Product team must emit the specified data to be supported by IDEAS Analytics.

| Friendly Name (Id) | Source Repo | Event Type | Conditions | Required Schemas |
|-----|-------------|------------|------------|------------------|
| FeatureA_Item_Rendered | FeatureUsageRepo | ItemRendered | Emit when an item is rendered to the user | [FeatureUsageAction Schema](../Schemas/Ms.FeatureUsage.Action.v1.json) |
| FeatureA_Item_Clicked | FeatureUsageRepo | ItemClicked | Emit when user clicks an item | [FeatureUsageAction Schema](../Schemas/Ms.FeatureUsage.Action.v1.json) |
| FeatureA_Item_Dismissed | FeatureUsageRepo | ItemDismissed | Emit when user dismisses an item | [FeatureUsageAction Schema](../Schemas/Ms.FeatureUsage.Action.v1.json) |

### Filter Clauses for these Events

- EventName must be `FeatureUsage`
- EventType must be one of: `ItemRendered`, `ItemClicked`, `ItemDismissed`
- ProductInformation.EntryPoint must match pattern `^FeatureA_.*`

### Additional Requirements for these Events

- `EventType` must not be null
- `ProductInformation.EntryPoint` must be a valid String
- `ProductInformation.EntryPoint` must match pattern `^FeatureA_.*` when `IsFeatureASurface` is derived as true
```

### Output: JSON Schema (Ms.FeatureUsage.Action.v1.json)

```json
{
    "version": "1.0.0",
    "schemas": [
        {
            "name": "FeatureUsageAction",
            "fields": [
                {
                    "name": "EventType",
                    "description": "Type of action event. Consumed by IsUserAction, ActionCategory.",
                    "required": true,
                    "type": "String",
                    "constraints": {
                        "oneOf": ["ItemRendered", "ItemClicked", "ItemDismissed"]
                    }
                },
                {
                    "name": "ProductInformation",
                    "type": "Object",
                    "properties": {
                        "EntryPoint": {
                            "type": "String",
                            "description": "Entry point identifier. Consumed by IsFeatureASurface, EntryPointCategory.",
                            "constraints": {
                                "oneOf": ["FeatureA_Action1", "FeatureA_Action2", "FeatureA_Action3"],
                                "pattern": "^FeatureA_.*"
                            }
                        }
                    }
                }
            ]
        }
    ]
}
```

---

## Example 2: Adding New Expected Values to Existing ESA

When constraints identify new values for an already-documented field:

**Input Constraint:**
```markdown
#### Field: `EventType`

| Property | Value |
|----------|-------|
| **Expected Values** | `"NewEventType1"`, `"NewEventType2"` |
| **Consumed By** | `NewMetric` |
```

**Action 1: Update ESA Markdown Event Table**

```markdown
| NewFeature_Event1 | FeatureUsageRepo | NewEventType1 | Emit when new action 1 occurs | [Schema](../Schemas/Ms.FeatureUsage.Action.v1.json) |
| NewFeature_Event2 | FeatureUsageRepo | NewEventType2 | Emit when new action 2 occurs | [Schema](../Schemas/Ms.FeatureUsage.Action.v1.json) |
```

**Action 2: Update Filter Clauses**

```markdown
- EventType must be one of: `ExistingValue1`, `ExistingValue2`, `NewEventType1`, `NewEventType2`
```

**Action 3: Update JSON Schema `constraints.oneOf`**

```json
{
    "name": "EventType",
    "description": "Type of event. Consumed by ExistingMetric, NewMetric.",
    "required": true,
    "type": "String",
    "constraints": {
        "oneOf": [
            "ExistingValue1",
            "ExistingValue2",
            "NewEventType1",
            "NewEventType2"
        ]
    }
}
```

---

## Example 3: Documenting Nested Object Property

**Input Constraint:**
```markdown
#### Field: `Details.ActionName`

| Property | Value |
|----------|-------|
| **Type** | String |
| **Expected Values** | `"Submit"`, `"Cancel"`, `"Retry"` |
| **Consumed By** | `ActionOutcome` |
```

**Output: ESA Markdown Additional Requirements**

```markdown
### Additional Requirements for these Events

- `Details.ActionName` must be one of: `Submit`, `Cancel`, `Retry`
- `Details.ActionName` must not be null when action outcome is tracked
```

**Output: JSON Schema**

```json
{
    "name": "Details",
    "type": "Object",
    "properties": {
        "ActionName": {
            "type": "String",
            "description": "Name of the action. Consumed by ActionOutcome.",
            "constraints": {
                "oneOf": ["Submit", "Cancel", "Retry"]
            }
        }
    }
}
```

---

## Example 4: Documenting Array Element Property

**Input Constraint:**
```markdown
#### Field: `ActionList[].Status`

| Property | Value |
|----------|-------|
| **Type** | String |
| **Expected Values** | `"Success"`, `"Failure"`, `"Pending"` |
| **Consumed By** | `ActionSuccessRate` |
```

**Output: JSON Schema**

```json
{
    "name": "ActionList",
    "type": "Array",
    "items": {
        "type": "Object",
        "properties": {
            "Status": {
                "type": "String",
                "description": "Status of the action. Consumed by ActionSuccessRate.",
                "constraints": {
                    "oneOf": ["Success", "Failure", "Pending"]
                }
            }
        }
    }
}
```

---

## Example 5: Event Sink Path Discovery

From `otelCopilotConnector.ts`:

```typescript
// ROW paths
const rowMainPath = "/shares/OSIUpload.prod/Aria/prd/datastream/%Y/%m/%d/%Y%m%d_%h_AriaEvents.log";
const rowNonOPGPath = "/shares/OSIUpload.prod/Aria/NonOPGRaw/prd/datastream/%Y/%m/datastream_%Y_%m_%d_%h.log";

// EUDB paths
const eudbMainPath = "abfss://filesystem@osiuploadprodeu.dfs.core.windows.net/Raw/Aria/prd/prd/datastream/%Y/%m/%d/%h/datastream_%Y_%m_%d_%h.log";
const eudbNonOPGPath = "abfss://filesystem@osiuploadprodeu.dfs.core.windows.net/Raw/Aria/prd/NonOPGRaw/prd/datastream/%Y/%m/%d/%h/datastream_%Y_%m_%d_%h.log";
```

Becomes in the ESA:

```markdown
# Event Sink

| Path | SLA | Start Date | Access Instructions |
| ---- | --- | ---------- | ------------------- |
| **ROW**: `/shares/OSIUpload.prod/Aria/prd/datastream/%Y/%m/%d/%Y%m%d_%h_AriaEvents.log` | End of Hour N + 2 hours, UTC | 2025-01-01 | Join Office 365 Core ADO org |
| **ROW NonOPG**: `/shares/OSIUpload.prod/Aria/NonOPGRaw/prd/datastream/%Y/%m/datastream_%Y_%m_%d_%h.log` | End of Hour N + 2 hours, UTC | 2025-01-01 | Join Office 365 Core ADO org |
| **EUDB**: `abfss://filesystem@osiuploadprodeu.dfs.core.windows.net/Raw/Aria/prd/prd/datastream/%Y/%m/%d/%h/datastream_%Y_%m_%d_%h.log` | End of Hour N + 2 hours, UTC | 2025-01-01 | Join Office 365 Core ADO org |
| **EUDB NonOPG**: `abfss://filesystem@osiuploadprodeu.dfs.core.windows.net/Raw/Aria/prd/NonOPGRaw/prd/datastream/%Y/%m/%d/%h/datastream_%Y_%m_%d_%h.log` | End of Hour N + 2 hours, UTC | 2025-01-01 | Join Office 365 Core ADO org |
```
