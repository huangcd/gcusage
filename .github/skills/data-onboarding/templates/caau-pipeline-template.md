# CAAU (Counted Action + Active Usage) Pipeline Template

**File location:** `src/AlwaysOn/configs/{ProductName}/CAAU/{DatasetName}_CAAU.ts`

---

## CAAU Pipeline Template

```typescript
// src/AlwaysOn/configs/{ProductName}/CAAU/{DatasetName}_CAAU.ts
import * as path from "path";
import { dateTime } from "@nitro/nitro";
import { AggregationBuilder, AggregationParameterConfig, ColumnSchema } from "@labs/alwayson";
import { context } from "@alwaysOn/index";

// ============================================================================
// GDPR Tags
// ============================================================================
const GDPR_TAGS = [
    "Privacy.Asset.IntermediateEngineering",
    "Privacy.DataType.ProductAndServiceUsage",
    'Privacy.Subject.User.ObjectId(Column="UserId", Format=Privacy.Subject.User.ObjectId.AllowedFormat.String)',
    'Privacy.Column.TenantId(Column="OMSTenantId", Format=Privacy.Column.TenantId.AllowedFormat.Guid)',
];

// ============================================================================
// Schema Definition
// Copy inputSchema from upstream AV's outputSchema
// ============================================================================
const INPUT_SCHEMA: ColumnSchema[] = [
    { name: "Time", type: "DateTime", privacyCategory: "None", columnDescription: "Action timestamp" },
    { name: "Application", type: "string", privacyCategory: "None", columnDescription: "App name" },
    { name: "UserId", type: "string", privacyCategory: "EUPI", columnDescription: "User ID" },
    { name: "UserIdSpace", type: "string", privacyCategory: "None", columnDescription: "User ID space" },
    { name: "OMSTenantId", type: "string", privacyCategory: "OII", columnDescription: "Tenant ID" },
    { name: "Name", type: "string", privacyCategory: "None", columnDescription: "Action name" },
];

// ============================================================================
// Shared Settings
// ============================================================================
const CLUSTERED_BY = [
    { name: "UserId", direction: "Asc" as const },
    { name: "OMSTenantId", direction: "Asc" as const },
];

const VIEW_PARAMETERS = [
    { name: "StartDate", type: "DateTime" as const, isWindowStart: true, isWindowEnd: false },
    { name: "EndDate", type: "DateTime" as const, isWindowStart: false, isWindowEnd: true },
];

// ============================================================================
// Pipeline Configuration
// ============================================================================
const config: AggregationParameterConfig = {
    name: "TODO_DatasetName_CAAU",
    dataSetName: "TODO_DatasetName",
    dataBoundaries: ["ROW", "EUDB"],
    isCAU: true,
    enabled: true,
    isPrelim: false,
    audience: "Commercial",  // IMPORTANT: Only "Commercial" | "Consumer" - "Neutral" is NOT valid for CAAU!
    isFeatureOnboard: false,
    addProcessDate: false,
    scenarios: [],
    gdprTags: GDPR_TAGS,
    
    // SND (Standard Numeric Dimension) Configuration
    // Default: SND-only mode (no legacy string-based pipeline)
    StringBasedEnabled: false,
    standardNumericDimensionAVEnabled: true,
    
    // Schema Definition
    schemaDefinition: {
        inputSchema: INPUT_SCHEMA,
        cauSchemaDiff: { remove: ["IsInternalUser", "ProcessDate"] },
        auViewSchemaDiff: { remove: ["ActionCount"] },
        auActivityOutputSchemaDiff: { add: ["ActionCount"] },
    },
    
    // Input Interface (from upstream AV string-based view)
    inputDataInterface: {
        name: "TODO_AVViewName",
        version: 1,
        variableName: "inputData",
        arguments: [],
    },
    
    // Input Interface (from upstream AV SND view)
    inputSNDDataInterface: {
        name: "TODO_AVSNDViewName",
        version: 1,
        variableName: "AV_SND",
    },
    
    // Counted Actions (CA) Config
    countedActions: {
        licenseModel: "Subscription",  // "Subscription" | "Freemium"
        clusteredBy: CLUSTERED_BY,
        references: [],
        pipelineSettings: {
            frequency: "Daily",
            tokenAllocation: 50,
            pipelineStartDate: "TODO_StartDate",
            delay: "0.00:40:00",
            maxConcurrency: 12,
            partitionType: "Range",
            partitionBucketCount: 500,
        },
        viewSettings: {
            export: true,
            sla: "1.10:00:00",
            parameters: VIEW_PARAMETERS,
            description: "TODO_CA_Description",
            documentationUrl: "TODO_DocUrl",
        },
        activitySettings: { useLatestProfile: true },
    },
    
    // Active Usage (AU) Config
    activeUsage: {
        clusteredBy: CLUSTERED_BY,
        pipelineSettings: {
            frequency: "Daily",
            tokenAllocation: 20,
            pipelineStartDate: "TODO_StartDate",
            delay: "0.00:40:00",
            maxConcurrency: 12,
            partitionType: "Range",
            partitionBucketCount: 500,
        },
        viewSettings: {
            export: true,
            sla: "1.10:00:00",
            parameters: VIEW_PARAMETERS,
            description: "TODO_AU_Description",
            documentationUrl: "TODO_DocUrl",
        },
        activitySettings: { useLatestProfile: true },
    },
    
    // Defragmentation
    defragmentation: true,
    defragmentationStartDate: "TODO_StartDate",
    baseCA: {},
};

// ============================================================================
// Builder Registration
// ============================================================================
export const {DatasetName}CAAUBuilder = new AggregationBuilder(config, context).register();

// ============================================================================
// Test Entry Point
// ============================================================================
if (path.resolve(process.argv[1]) === __filename) {
    {DatasetName}CAAUBuilder.test(dateTime.utc(2026, 1, 15), dateTime.utc(2026, 1, 16));
}

export default {DatasetName}CAAUBuilder;
```

---

## TODO Checklist

- [ ] `name` (required)
- [ ] `dataSetName`
- [ ] `scenarios` (required, can be empty array)
- [ ] `pipelineStartDate` (in CA and AU settings)
- [ ] `defragmentationStartDate`
- [ ] `inputDataInterface.name` (upstream AV string-based view name - check `exposeViews/` folder)
- [ ] `inputSNDDataInterface.name` (upstream AV SND view name - typically `{DatasetName}ClientSNDActions`)

- [ ] `schemaDefinition.inputSchema` (copy from AV outputSchema)
- [ ] `schemaDefinition.*SchemaDiff` (adjust based on needs)
- [ ] `viewSettings.sla` (required! format: "days.hours:minutes:seconds")
- [ ] `description` / `documentationUrl` (for both CA and AU)
- [ ] **`audience` must be "Commercial" or "Consumer"** - NOT "Neutral"!

---

## Key Configuration Notes

### SND (Standard Numeric Dimension) - Default Mode

New pipelines default to **SND-only mode** (no legacy string-based pipeline):

| Parameter | Value | Purpose |
|-----------|-------|---------|
| `StringBasedEnabled` | `false` | Disable legacy string-based dimension pipeline |
| `standardNumericDimensionAVEnabled` | `true` | Enable SND pipeline |

| `inputSNDDataInterface` | AV SND view reference | SND action data input |

### Audience

**CRITICAL**: CAAU only supports `"Commercial"` or `"Consumer"`. Using `"Neutral"` will cause errors!

### Input Interface

The `inputDataInterface.name` should reference the AV view generated by the upstream AV pipeline. Check the `exposeViews/` folder for the exact name (usually `{DatasetName}Actions_V1`).

### Schema Diffs

| Field | Purpose |
|-------|---------|
| `cauSchemaDiff` | Columns to add/remove for CA+AU base schema |
| `auViewSchemaDiff` | Columns to remove from AU view (e.g., `ActionCount`) |
| `auActivityOutputSchemaDiff` | Columns to add to AU activity output |

### License Model

| Model | Use Case |
|-------|----------|
| `"Subscription"` | Paid/licensed products (default) |
| `"Freemium"` | Free products with optional paid tiers |

---

## Schema Flow

```
AV outputSchema → CAAU inputSchema
                 ↓
           CA views (counted actions by date)
                 ↓
           AU views (active users by date)
```

---

## Next Steps

After CAAU layer is complete:
1. Create a `dev.ts` test file to test the full pipeline chain
2. Run E2E testing - see [nitro-test skill](../../nitro-test/SKILL.md)
