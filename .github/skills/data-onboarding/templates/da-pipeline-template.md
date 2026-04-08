# Data Acquisition Pipeline Templates

This file contains source-specific configurations. The common pipeline structure is the same for all sources.

**File location:** `src/AlwaysOn/configs/{ProductName}/DataAcquisition/{PipelineName}.ts`

---

## Common Structure (All Sources)

```typescript
import * as path from "path";
import { dateTime } from "@nitro/nitro";
import { Duration } from "luxon";
import { DataAcquisitionBuilder, DataAcquisitionParameterConfig, ColumnSchema } from "@labs/alwayson";
import { context } from "@alwaysOn/index";

// ============================================================================
// GDPR Tags
// Generated based on schema - ALL EUPI/OII columns must be tagged:
// - TenantId (OII) -> Privacy.Column.TenantId
// - UserId/ObjectId (EUPI) -> Privacy.Subject.User.ObjectId
// - Puid (EUPI) -> Privacy.Subject.User.Puid
// Always include dataset-level tags: ProductAndServiceUsage, IntermediateEngineering
// ============================================================================
const GDPR_TAGS = [
    'Privacy.Column.TenantId(Column="TenantId", Format=Privacy.Column.TenantId.AllowedFormat.Guid)',
    'Privacy.Subject.User.ObjectId(Column="ObjectId", Format=Privacy.Subject.User.ObjectId.AllowedFormat.String)',
    'Privacy.Subject.User.Puid(Column="UserIdPUID", Format=Privacy.Subject.User.Puid.AllowedFormat.CommonSchema)',
    'Privacy.DataType.ProductAndServiceUsage',
    'Privacy.Asset.IntermediateEngineering',
];

// ============================================================================
// Input Schema
// ============================================================================
const INPUT_SCHEMA = [
    { name: "TIMESTAMP", type: "DateTime", privacyCategory: "None" },
    { name: "TenantId", type: "string", filterEdpsTenantIds: true, privacyCategory: "OII" },
    { name: "ObjectId", type: "string", privacyCategory: "EUPI" },
    { name: "PluginExecutions", type: "ARRAY<STRUCT<PluginId:string, PluginType:string, AppKind:string>>", privacyCategory: "None" },
    // ... more columns
] as ColumnSchema[];

// ============================================================================
// Output Schema 
// ============================================================================
const OUTPUT_SCHEMA = [
    { name: "TIMESTAMP", type: "DateTime", privacyCategory: "None", columnDescription: "Event timestamp" },
    { name: "TenantId", type: "string", privacyCategory: "OII", columnDescription: "Tenant identifier" },
    { name: "ObjectId", type: "string", privacyCategory: "EUPI", columnDescription: "User object ID" },
    // ... more columns
] as ColumnSchema[];

// ============================================================================
// Pipeline Configuration
// ============================================================================
const pipelineConfig: DataAcquisitionParameterConfig = {
    dataBoundaries: ["ROW", "EUDB"],  // Specify both if needed
    enabled: true,
    filePath: __filename,
    name: "MyPipeline",
    description: "Description",
    devOwner: "{alias}@microsoft.com",  // Get alias: (az account show --query "user.name" -o tsv).Split('@')[0]
    privacyReviewAssessmentLink: "https://...",
    
    frequency: "Hour",  // or "Day"
    startTime: dateTime.utc(2025, 8, 1),
    startTimeEUDB: dateTime.utc(2025, 8, 1),  // Optional: different EUDB start
    delay: Duration.fromObject({ hours: 5 }),  // Luxon Duration - NOT @nitro/nitro duration!
    
    layout: { container: "Publish", category: "Acquisitions", entity: "User", audience: "Neutral", path: "UDP"},
    tokenAllocation: 100,
    monitor: { monitorStartDate: dateTime.utc(2025, 12, 1), sla: Duration.fromObject({ days: 1, hours: 10 }) },
    
    // inputGroups/inputGroupsEUDB: See "Source" sections below for structure based on data source type
    inputGroups: [/* ... */],
    inputGroupsEUDB: [/* ... (optional) */],
    
    // NOTE: Only ONE transform field - use query.context.partition for ROW/EUDB separation
    transform: (ctx, query) => {
        // Select input groups based on partition
        const inputGroupNames = query.context.partition === "EUDB"
            ? pipelineConfig.inputGroupsEUDB!.map(g => g.name)
            : pipelineConfig.inputGroups!.map(g => g.name);
        
        // Union all input groups
        const [first, ...rest] = inputGroupNames;
        let output = ctx.getInputGroup(first);
        for (const name of rest) {
            output = output.union(ctx.getInputGroup(name), "all");
        }
        // Optional: rename column
        output = output
            .withColumns((cols) => ({
                NewColumn: cols.string("OldColumn"),
            }))
            .select(
                "NewColumn",
                "Column1",
                "Column2",
            );
        ctx.setOutputGroup("MyPipeline", output);
    },
    
    outputGroups: [{
        alias: "MyPipeline",
        export: true,
        clusteredBy: ["ObjectId"],
        gdprTags: GDPR_TAGS,
        schema: OUTPUT_SCHEMA,
    }],
};

// ============================================================================
// Builder Registration
// ============================================================================
export const MyPipeline_Builder = new DataAcquisitionBuilder(pipelineConfig, context).register();

// ============================================================================
// Test Entry Point
// ============================================================================
if (path.resolve(process.argv[1]) === __filename) {
    // Run: cd sources/dev/NitroUMDP && npx tsx src/AlwaysOn/configs/{ProductName}/DataAcquisition/{PipelineName}.ts
    // Use recent date (today - 5 days recommended)
    MyPipeline_Builder.test(
        dateTime.utc(2026, 1, 16, 0),  // Start: YYYY, MM, DD, HH (hourly) or YYYY, MM, DD (daily)
        dateTime.utc(2026, 1, 16, 1),  // End: 1 hour (hourly) or 1 day (daily) later
        [],                             // Additional entities (empty if independent)
        "MyPipeline_Test"               // Test name
    );
}
```

---

## Source: ADLS (Azure Data Lake Store)

**Supported formats** (auto-detected from `pathFormat` extension): `.ss`, `.parquet`, `.orc`, `.csv`, `.tsv`, `.json`

```typescript
inputGroups: [
    {
        name: "BizChatHourly",
        inputExternalSources: [
            {
                name: "BizChatHourly",
                azureDataLakeStore: {
                    pathFormat: "/shares/exchange.storage.prod/local/MSAI/BizChat/%Y/%m/%d/%h/data.ss",
                    indicators: [
                        {
                            pathFormat: "/shares/exchange.storage.prod/local/MSAI/BizChat/Indicator/%Y/%m/%d/ready_%Y_%m_%d_%h.txt",
                        }
                    ],
                    // extractor: Optional - only needed for custom parsing logic
                },
                dataCleanChain: [[...INPUT_SCHEMA]],
            },
        ],
    },
],
inputGroupsEUDB: [
    {
        name: "BizChatHourly",
        inputExternalSources: [
            {
                name: "BizChatHourly_EUDB",
                azureDataLakeStore: {
                    pathFormat: "/shares/exchange.storage.eudb/local/MSAI/BizChat/%Y/%m/%d/%h/data.ss",
                    indicators: [...],
                },
                dataCleanChain: [[...INPUT_SCHEMA]],
            },
        ],
    },
],
```

> **Note**: For complex extraction logic that `dataCleanChain` cannot handle (e.g., nested struct parsing, custom file formats), use `extractor` property with a custom SCOPE script file.

---

## Source: Nitro View (InputTransformer)

Reference: `CopilotExtensibilityFast_Meta.ts`

```typescript
import { InputTransformer } from "@labs/alwayson";
import { BizChatHourly_Ext_V1 } from "@alwaysOn/configs/BizChat/DataAcquisition/BizChatHourly/BizChatHourly_Ext_V1";
import { BizChatHourly_EUDB_Ext_V1 } from "@alwaysOn/configs/BizChat/DataAcquisition/BizChatHourly/BizChatHourly_EUDB_Ext_V1";

inputGroups: [
    {
        name: "CopilotExtensibilityFast",
        inputTransformers: [
            {
                name: "BizChatHourly_Ext",
                source: BizChatHourly_Ext_V1,  // Reference to exported Nitro view
                dataCleanChain: [[...INPUT_SCHEMA]],
            },
        ],
    },
],
inputGroupsEUDB: [
    {
        name: "CopilotExtensibilityFast",
        inputTransformers: [
            {
                name: "BizChatHourly_EUDB_Ext",
                source: BizChatHourly_EUDB_Ext_V1,  // EUDB version of the view
                dataCleanChain: [[...INPUT_SCHEMA]],
            },
        ],
    },
],
```

---

## Source: Kusto (Azure Data Explorer)

**Schema Discovery**: Use `mcp_alwayson-mcp_kusto_query` to get schema and sample data:
```kql
// Get schema → use for INPUT_SCHEMA and project clause
YourTableOrFunction | getschema

// Get sample data to understand data types and values
YourTableOrFunction | take 10
```

Then use the schema result to:
1. Build `INPUT_SCHEMA` with correct column names and types
2. Fill in the `| project` clause with the columns you need

```typescript
// Example: If getschema returns columns: Timestamp, TenantId, UserId, EventType
// Then use them in INPUT_SCHEMA and project clause below

function constructKustoQuery(): string {
    return `
    set notruncation;
    let ['_startTime'] = datetime('@{pipeline().parameters.windowStart}');
    let ['_endTime'] = datetime('@{pipeline().parameters.windowEnd}');
    cluster('YourCluster').database('YourDB').YourTableOrFunction
    | where Timestamp >= _startTime and Timestamp < _endTime
    | project Timestamp, TenantId, UserId, EventType  // ← columns from getschema
`;
}

inputGroups: [
    {
        name: "MyPipeline_ROW",
        inputExternalSources: [
            {
                name: "MyPipeline_ROW",
                dataSource: "O365" as const,
                gdprTags: GDPR_TAGS,
                azureDataExplorer: {
                    linkedService: "YourKustoLinkedService" as const,
                    linkedServiceVersion: 2 as const,
                    appendProjectionToQuery: true as const,
                    query: constructKustoQuery(),
                },
                dataCleanChain: [[...INPUT_SCHEMA]],
            },
        ],
    },
],
```

---

## Source: Azure Blob Storage

```typescript
inputGroups: [
    {
        name: "MyPipeline_ROW",
        inputExternalSources: [
            {
                name: "MyPipeline_ROW",
                dataSource: "O365",
                gdprTags: GDPR_TAGS,
                azureBlobStorage: {
                    linkedService: "YourBlobLinkedService" as const,
                    linkedServiceVersion: 1 as const,
                    sourceFolder: "container/path/to/folder",
                    sourceFileName: "data.parquet",
                    sourceFileFormat: "parquet",
                    recursive: false,
                    // For CSV/TSV:
                    // delimiterTextFileExtractOptions: { delimiter: ",", firstRowAsHeader: true },
                },
                dataCleanChain: [[...INPUT_SCHEMA]],
            },
        ],
    },
],
```

---

## dataCleanChain Patterns

`dataCleanChain` defines the schema of columns from the source. It's a 2D array `[[...columns]]`.

### Advanced: Clean Operations

Each column can have a `clean` property for data transformation:

```typescript
dataCleanChain: [[
    // Rename column
    { name: "OldName", type: "string", privacyCategory: "None", 
      clean: { rename: "NewName" } },
    
    // Fill null/empty with default
    { name: "Region", type: "string", privacyCategory: "None", 
      clean: { fillna: "Unknown" } },
    
    // Cast to different type
    { name: "Count", type: "long", privacyCategory: "None", 
      clean: { cast: "int" } },
    
    // Use type default for null (default(string), default(int), etc.)
    { name: "OptionalField", type: "string", privacyCategory: "None", 
      clean: { typeDefault: true } },
    
    // Constant value
    { name: "Source", type: "string", privacyCategory: "None", 
      clean: { constant: "'Kusto'" } },
    
    // Resolve from expression
    { name: "FullName", type: "string", privacyCategory: "None", 
      clean: { resolver: "FirstName + ' ' + LastName" } },
    
    // Extract from map/dictionary
    { name: "ExtractedValue", type: "string", privacyCategory: "None", 
      clean: { fromMap: { mapName: "Properties", key: "value" } } },
    
    // Explode array into rows
    { name: "ItemId", type: "string", privacyCategory: "None", 
      clean: { explode: "Items" } },
    
    // Filter rows (drop if null)
    { name: "RequiredField", type: "string", privacyCategory: "None", 
      clean: { dropna: true } },
    
    // Filter rows (where clause)
    { name: "Status", type: "string", privacyCategory: "None", 
      clean: { where: "Status != 'Deleted'" } },
]]
```

### Special Column Properties

```typescript
// Filter out EDPS tenant IDs (Microsoft test tenants)
{ name: "TenantId", type: "string", filterEdpsTenantIds: true, privacyCategory: "OII" },

// Map source column name to different output name
{ name: "UserId", rawName: "user_id", type: "string", privacyCategory: "EUPI" },
```

---

## TODO Checklist

- [ ] `name` / `description`
- [ ] `startTime` / `startTimeEUDB` / `frequency`
- [ ] `privacyReviewAssessmentLink`
- [ ] `linkedService` / `linkedServiceVersion` (for Kusto, Blob)
- [ ] `filterEdpsTenantIds: true` on TenantId columns in schema
- [ ] `OUTPUT_SCHEMA` with `columnDescription`
- [ ] `GDPR_TAGS` matching schema columns
- [ ] `inputGroups` and `inputGroupsEUDB` (if EUDB needed)
- [ ] `dataBoundaries` - include "EUDB" if using `inputGroupsEUDB`
- [ ] `dataSource` - must use `as const` (e.g., `dataSource: "O365" as const`)
- [ ] `entity` - must be a valid entity type (e.g., `"User"`, `"Tenant"`, `"Application"`)
