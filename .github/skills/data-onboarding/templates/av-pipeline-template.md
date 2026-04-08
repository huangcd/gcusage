# Action View (AV) Pipeline Template

**File location:** `src/AlwaysOn/configs/{ProductName}/AV/{DatasetName}_AV.ts`

---

## AV Pipeline Template

```typescript
// src/AlwaysOn/configs/{ProductName}/AV/{DatasetName}_AV.ts
import * as path from "path";
import { dateTime } from "@nitro/nitro";
import { ActionViewBuilder, ActionViewParameterConfig, ColumnSchema } from "@labs/alwayson";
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
// Copy inputSchema from upstream DA's outputSchema
// ============================================================================
const INPUT_SCHEMA: ColumnSchema[] = [
    { name: "Time", type: "DateTime", privacyCategory: "None", columnDescription: "Action timestamp" },
    { name: "UserId", type: "string", privacyCategory: "EUPI", columnDescription: "User ID" },
    { name: "UserIdSpace", type: "string", privacyCategory: "None", columnDescription: "User ID space" },
    { name: "Name", type: "string", privacyCategory: "None", columnDescription: "Action name" },
    { name: "Application", type: "string", privacyCategory: "None", columnDescription: "App name" },
    { name: "OMSTenantId", type: "string", privacyCategory: "OII", columnDescription: "Tenant ID" },
];

// Output schema - what the AV produces (required!)
const OUTPUT_SCHEMA: ColumnSchema[] = [
    // Same as INPUT_SCHEMA if no transforms, or add custom columns here
    ...INPUT_SCHEMA,
];

// ============================================================================
// Pipeline Configuration
// ============================================================================
const config: ActionViewParameterConfig = {
    name: "TODO_DatasetName_AV",
    dataSetName: "TODO_DatasetName",
    dataBoundaries: ["ROW", "EUDB"],
    filePath: __filename,  // Required when using Script mode
    pipelineBucket: "Others",
    enabled: true,
    audience: "Neutral",  // "Neutral" | "Commercial" | "Consumer" - all valid for AV
    telemetrySource: "",
    isFeatureOnboard: true,
    isCopilotOnboard: false,
    standardNumericDimensionEnabled: true,
    outputSchema: OUTPUT_SCHEMA,
    gdprTags: GDPR_TAGS,
    
    // Pipeline Settings
    pipelineSettings: {
        frequency: "Daily",
        viewFrequency: "Daily",
        tokenAllocation: 100,
        pipelineStartDate: "TODO_StartDate",  // ISO format: "2026-01-01T00:00:00Z"
        maxConcurrency: 5,
        partitionType: "Range",
        partitionBucketCount: 500,
        delay: "0.00:00:00",
        references: [],
        clusteredBy: [
            { name: "UserId", direction: "Asc" },
            { name: "Name", direction: "Asc" },
        ],
    },
    
    // View Settings
    viewSettings: {
        export: true,
        delay: "0.00:00:00",
        dailySLA: "0.10:00:00",
        description: "TODO_Description",
        documentationUrl: "TODO_DocUrl",
    },
    
    // Mapper: Use Script mode when DA columns need renaming or custom logic
    // If DA already has standard columns (Time, Name, Application, etc.), omit mappings
    mappings: {
        mode: "Script",
        mapperName: "TODO_DatasetName_Script",  // File: {DatasetName}_Script.ts (no .ts extension)
    },
    
    // Input Interface (from upstream DA)
    inputDataInterfaces: [
        { name: "TODO_InputInterface_Int", version: 1, variableName: "InputData" },
    ],
    outputDatasetVariableName: "result",
    
    // Schema Definition
    schemaDefinition: {
        inputSchema: INPUT_SCHEMA,
        // If mapper renames columns, add customColumns + diffs:
        // customColumns: [{ name: "Time", type: "DateTime", privacyCategory: "None", columnDescription: "..." }],
        // activitySchemaDiff: { add: ["Time", "Application", "Name", "UserIdSpace", ...], remove: ["TIMESTAMP", "Action"] },
        // viewInputSchemaDiff: { add: [...], remove: [...] },
        // viewOutputSchemaDiff: { add: [...], remove: [...] }
    },
};

// ============================================================================
// Builder Registration
// ============================================================================
export const {DatasetName}AVBuilder = new ActionViewBuilder(config, context).register();

// ============================================================================
// Test Entry Point
// ============================================================================
if (path.resolve(process.argv[1]) === __filename) {
    {DatasetName}AVBuilder.test(dateTime.utc(2026, 1, 15), dateTime.utc(2026, 1, 16));
}

export default {DatasetName}AVBuilder;
```

---

## Script Mapper Template (when needed)

**When to use Script mapper:**
- DA columns need renaming (e.g., `TIMESTAMP` → `Time`, `Action` → `Name`)
- Need to add constant columns (e.g., `Application`, `UserIdSpace`)
- Custom filtering or transformation logic

**When NOT needed:**
- DA already outputs standard AV columns (`Time`, `Name`, `Application`, `UserId`, `UserIdSpace`, `OMSTenantId`)

**File:** `src/AlwaysOn/configs/{ProductName}/AV/{DatasetName}_Script.ts`

```typescript
import { ScriptMapper } from "@labs/alwayson";
import { DynamicSchema, DynamicTransform, ScopeActivityQuery } from "@nitro/nitro";
import { ActionViewParameter } from "@pipelineBuilders/index";
import UpstreamDA_Int_V1 from "@alwaysOn/exposeViews/UpstreamDA_Int_V1";

export const {DatasetName}_Script: ScriptMapper<ActionViewParameter> = (
    query: ScopeActivityQuery,
    parameter: ActionViewParameter,
    schema: DynamicSchema
): DynamicTransform => {
    // Null check required - exposed view can be undefined at compile time
    if (!UpstreamDA_Int_V1) {
        throw new Error("UpstreamDA_Int_V1 is not available. Ensure DA pipeline is built first.");
    }
    let rawData = query.read(UpstreamDA_Int_V1).toDynamic().named("rawData");

    // Rename/add columns to standard AV schema
    rawData = rawData.withColumns((cols, lang) => ({
        Time: cols.dateTime("TIMESTAMP"),           // Rename: TIMESTAMP → Time
        Name: cols.string("Action"),                // Rename: Action → Name
        Application: lang.string.literal("MyApp"),  // Add constant
        UserIdSpace: lang.string.literal("AAD"),    // Add constant
        UserId: cols.string("UserId"),              // Pass through
        OMSTenantId: cols.string("OMSTenantId"),    // Pass through
        // ... custom columns
    }));

    return rawData;
};

export default {DatasetName}_Script;
```

**Note:** `mapperName` in AV config must match the exported function name (without `.ts` extension).

---

## TODO Checklist

- [ ] `name` (required)
- [ ] `dataSetName`
- [ ] `standardNumericDimensionEnabled` (default: `true` — generates SND activity + SND view)
- [ ] `outputSchema` (required)
- [ ] `pipelineStartDate` (ISO format)
- [ ] `inputDataInterfaces[0].name` (upstream DA view name)
- [ ] `mappings.mapperName` (or remove mappings if not needed)
- [ ] `schemaDefinition.inputSchema` (copy from DA outputSchema)
- [ ] `description` / `documentationUrl`
- [ ] **DO NOT add `enableFunnel`** - this property does not exist!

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

## Next Steps

After AV layer is complete:
1. Verify output schema matches CAAU expectations
2. Create CAAU layer pipeline - see [caau-pipeline-template.md](caau-pipeline-template.md)
