# Data Patterns

Patterns for datasets, connectors, data reading/writing, and cross-partition operations.

---

## StructuredStream Dataset Class Pattern

Create reusable dataset classes:

```typescript
import { StructuredStream, Schema, column } from "@nitro/nitro";
import { ideasPath } from "@labs/ideas";

class MyDataSchema extends Schema {
    Date = column.dateTime("None", { description: "Date" });
    OMSTenantId = column.string("OII", { description: "Tenant ID" });
    ActiveUserCount = column.long("None", { description: "Active users" });
}

class MyDataset extends StructuredStream<MyDataSchema> {
    constructor() {
        super(
            {
                name: "My_Dataset_Name",
                version: 1,
                path: ideasPath.publish({
                    category: "Usage",
                    entity: "Tenant",
                    audience: "Commercial",
                    assetName: "MyAssetName",
                }),
                partitioning: { type: "range" },
                clusteredBy: ["OMSTenantId"],
                gdprTags: (t) => [t.asset.nonPersonal],
                expiryTimeInDays: 540,
            },
            new MyDataSchema()
        );
    }
}

export const MyDataset_Dtst = new MyDataset();
```

### Dataset Configuration Options

| Option | Description | Example |
|--------|-------------|---------|
| `name` | Dataset name | `"Tnt_Daily_M365CopilotDAB_FP_Dtst"` |
| `version` | Schema version | `1` |
| `path` | Storage path | `ideasPath.publish({...})` |
| `partitioning.type` | Partitioning strategy | `"range"`, `"hash"` |
| `clusteredBy` | Columns to cluster by | `["OMSTenantId"]` |
| `gdprTags` | GDPR privacy tags | `(t) => [t.asset.nonPersonal]` |
| `expiryTimeInDays` | Data retention | `540` |

---

## UDM StructuredStream Factory Pattern

```typescript
import { UDMComponentFactory } from "@labs/udm";

const MyDataset = UDMComponentFactory.createUDMStructuredStream(
    "DerivedExtension",
    false,  // Is private
    {
        name: "MyApp_TenantUsage_Dataset",
        version: 3,
        path: ideasPath.publish({
            category: "Usage",
            entity: "Tenant",
            audience: "Commercial",
            path: "MyDataPath",
            assetName: "MyAssetName",
        }),
        clusteredBy: ["OMSTenantId"],
        gdprTags: (t: unknown) => ["Privacy.Asset.NonPersonal"],
        expiryTimeInDays: 540,
    },
    new MySchema(),
    [
        // Dimension joins
        {
            alias: "IDEASProduct",
            joinKey: "ProductKey",
            dimension: dimensions.IDEASProduct_v1,
        },
    ]
);
```

---

## Cross-Partition Copy Pattern (copyTo)

Use `copyTo()` on `PrimitiveDerivedExtensionStructuredStream`:

```typescript
import { PrimitiveDerivedExtensionStructuredStream } from "@labs/udm";

function createCrossPartitionCopy(
    appName: string,
    category: string,
    rollingWindow: 1 | 7 | 28,
    sourceDataset: PrimitiveDerivedExtensionStructuredStream<MySchema, unknown>,
    parallelCopies: number = 10
) {
    return sourceDataset.copyTo(
        workspace,
        {
            direction: {
                from: "EUDB",
                to: "ROW",
            },
            schedule: MySchedule,
            expiryTimeInDays: 540,
            jobPriority: 92,
            tokens: 370,
            concurrency: {
                maxQueued: 10,
                maxRuns: 10,
            },
            parallelCopies: parallelCopies,
        },
        `${appName}_${category}_TU_RL${rollingWindow}`
    );
}
```

### Copy Configuration Options

| Option | Description | Example |
|--------|-------------|---------|
| `direction.from` | Source partition | `"EUDB"`, `"ROW"` |
| `direction.to` | Destination partition | `"ROW"`, `"EUDB"` |
| `schedule` | When to run | `MySchedule` |
| `expiryTimeInDays` | Data retention | `540` |
| `parallelCopies` | Parallel copy threads | `10`, `20` |
| `jobPriority` | Priority (higher = important) | `92` |

---

## copyIDEAsDataset Pattern

Helper from `@labs/ideas` for cross-partition copy:

```typescript
import { copyIDEAsDataset } from "@labs/ideas";

export const MyDataset_EUCopy = copyIDEAsDataset(
    workspace,
    MyDataset,
    {
        direction: {
            from: "EUDB",
            to: "ROW",
        },
        schedule: PipelineSchedule,
        expiryTimeInDays: 540,
        concurrency: {
            maxRuns: 10,
            maxQueued: 10,
        },
    },
    "MyDataset_CRC"
);
```

### copyIDEAsDataset vs copyTo()

| Feature | `copyIDEAsDataset` | `dataset.copyTo()` |
|---------|-------------------|-------------------|
| Import | `@labs/ideas` | Method on `PrimitiveDerivedExtensionStructuredStream` |
| Use case | StructuredStream datasets | PrimitiveDerivedExtension |
| Returns | Copy pipeline | CopyResult |

---

## IDEAsScopeConnector Pattern

Create SCOPE connectors for external data:

```typescript
import { IDEAsScopeConnector, ideasLabPath } from "@labs/ideas";

class ConnectorOutputSchema extends Schema {
    Date = column.dateTime("None", { nullable: true });
    ProductKey = column.long("None", { nullable: true });
}

class ConnectorParams extends Parameters {
    HistoryDate = param.snapshotTime();
}

export class MyDataConnector extends IDEAsScopeConnector<ConnectorOutputSchema, ConnectorParams> {
    constructor() {
        super(
            (env: NitroEnvironment, partition: string) => ({
                name: "My_Data_Connector",
                version: 1,
                dataSource: "IDEAS",
                path: ideasLabPath.publish({
                    category: "Metrics",
                    entity: "Application",
                    audience: "Neutral",
                    assetName: "MyConnector",
                }),
                schedule: schedule.hourly(dateTime.utc(2025, 8, 31)),
                azureDataLake: env === "Production"
                    ? AzureDataLakeStorageResources.Production
                    : AzureDataLakeStorageResources.Test,
                dependsOn: (b) => b.waitFor({
                    pathFormat: "/shares/IDEAs.Prod.Data/MyPath/%Y/%m/%d/File_%Y_%m_%d_%h.ss",
                }),
            }),
            new ConnectorOutputSchema(),
            new ConnectorParams()
        );
    }

    definition(query: ScopeConnectorQuery<ConnectorOutputSchema>): TransformReturnType<ConnectorOutputSchema> {
        return query.scope(`
            result = EXTRACT Date, ProductKey
            FROM @inputPath
            USING Extractors.SStream();
        `);
    }
}
```

---

## IDEAsDeltaTable Pattern

Create Delta Lake tables:

```typescript
import { IDEAsDeltaTable, ideasLabPath } from "@labs/ideas";

class DeltaTableSchema extends Schema {
    Date = column.dateTime("None", { nullable: true });
    ProductKey = column.long("None", { nullable: true });
}

export class MyDeltaTable extends IDEAsDeltaTable<DeltaTableSchema> {
    constructor() {
        super(
            (env: NitroEnvironment, partition: string) => ({
                name: "My_DeltaTable",
                version: 1,
                path: ideasLabPath.publish({
                    category: "Metrics",
                    entity: "Application",
                    audience: "Neutral",
                    assetName: "MyDeltaTable",
                }),
                expiryTimeInDays: 540,
                gdprTags: (x) => x.asset.nonPersonal,
                shortcut: {
                    workspaceId: "workspace-guid",
                    lakehouseId: "lakehouse-guid",
                },
                azureDataLake: env === "Production"
                    ? AzureDataLakeStorageResources.Production
                    : AzureDataLakeStorageResources.Test,
            }),
            new DeltaTableSchema()
        );
    }
}
```

---

## Dimension Join Configuration Array

```typescript
const dimensionJoins = [
    {
        alias: "IDEASProduct",
        joinKey: "ProductKey",
        dimension: dimensions.IDEASProduct_v1,
    },
    {
        alias: "TrendType",
        joinKey: "TrendTypeKey",
        dimension: dimensions.TrendType_v1,
    },
];
```

---

## readPrimitiveDerivedExtension() Pattern

Read primitive derived extension datasets:

```typescript
const data = query.readPrimitiveDerivedExtension(
    dataset,
    {
        timeRange: (r) => r.from(r.windowStartTime).to(r.windowEndTime),
    },
    ["ProductKey", "TrendTypeKey"]  // Dimensions to include
);
```

---

## NitroEnvironment Conditional Config Pattern

```typescript
(env: NitroEnvironment, partition: string) => ({
    azureDataLake: env === "Production"
        ? AzureDataLakeStorageResources.Production_ROW
        : AzureDataLakeStorageResources.Test_ROW,
    // Other environment-specific config
})
```

---

## query.scope() Inline SCOPE Pattern

```typescript
const result = query.scope(`
    #DECLARE inputPath string = @"adl://store/path/to/data.ss";
    
    data = EXTRACT Col1 : string, Col2 : long
    FROM @inputPath
    USING Extractors.SStream();
    
    OUTPUT data TO @outputPath
    USING Outputters.SStream();
`);
```

---

## dependsOn waitFor Pattern

Wait for upstream dependencies:

```typescript
dependsOn: (b) => b.waitFor({
    isStreamSet: false,
    pathFormat: "/shares/IDEAs.Prod.Data/Publish/MyPath/%Y/%m/%d/File_%Y_%m_%d_%h.ss",
})
```

### Multi-Partition Indicator Map Pattern

For connectors with different paths per partition and consumption mode:

```typescript
const IndicatorMap: Record<string, Record<string, string>> = {
    Hourly: {
        ROW: "/shares/exchange.storage.prod/local/.../Indicator/%Y/%m/%d/File_%Y_%m_%d_%h.txt",
        EUDB: "abfss://filesystem@substrateadlsg2neuprod.dfs.core.windows.net/local/.../Indicator/%Y/%m/%d/File_%Y_%m_%d_%h.txt",
        GCCM: "/shares/exchange.storage.prod/local/.../GCCM/.../Indicator/%Y/%m/%d/File_%Y_%m_%d_%h.txt",
    },
    HourlyFast: {
        ROW: "/shares/exchange.storage.prod/local/.../Fast/Indicator/%Y/%m/%d/File_%Y_%m_%d_%h.txt",
        EUDB: "abfss://filesystem@substrateadlsg2neuprod.dfs.core.windows.net/local/.../Fast/Indicator/%Y/%m/%d/File_%Y_%m_%d_%h.txt",
    },
};

// Use in dependsOn
dependsOn: (b) => {
    b.waitFor({
        pathFormat: IndicatorMap[this.consumptionMode][partition],
        isStreamSet: false,
    });

    // Conditionally wait for additional partitions
    if (partition == "ROW" && this.consumptionMode == "Hourly") {
        b.waitFor({
            pathFormat: IndicatorMap[this.consumptionMode]["GCCM"],
            isStreamSet: false,
        });
    }
},
```

---

## SCOPE Conditional Compilation (#IF/#ENDIF)

Use SCOPE preprocessor directives for partition-specific logic:

```typescript
const logic = `
#DECLARE IsEuropeRegion bool = @dataBoundary == "ROW" ? false : true;
#DECLARE CopilotUsageView string = @dataBoundary == "ROW" 
    ? "/shares/exchange.storage.prod/local/.../View.view" 
    : "abfss://filesystem@substrateadlsg2neuprod.dfs.core.windows.net/local/.../View.view";

result = SELECT * FROM (
    VIEW @CopilotUsageView
    PARAMS (
        StartDateTime = @StartTime,
        EndDateTime = @windowEndInclusive,
        ConsumptionMode = "${this.consumptionMode}",
        IsEuropeRegion = @IsEuropeRegion
    )
);

#IF(@IsEuropeRegion==false) // Only for ROW partition
    GCCData = SELECT * FROM (
        VIEW @GCCView
        PARAMS (...)
    );
    
    result = SELECT * FROM result
             UNION ALL BY NAME
             SELECT * FROM GCCData;
#ENDIF
`;
```

---

## filterEDPSTenant Helper Pattern

Filter out EDPS (European Data Protection) tenants for compliance:

```typescript
import { filterEDPSTenant } from "@labs/ideas";

// Wrap your SCOPE logic with EDPS filtering
const finalScript = filterEDPSTenant(logic, ["TenantId"], outputSchema);
return query.scope(finalScript);
```

| Parameter | Description |
|-----------|-------------|
| `logic` | SCOPE script string |
| `tenantIdColumns` | Array of column names containing tenant IDs |
| `outputSchema` | DynamicSchema for the output |

---

## sparseMode Option Pattern

Control sparse reading behavior:

```typescript
const data = query.read(dataset, {
    sparseMode: "notSparse",  // or "sparse"
    timeRange: (r) => r.from(r.windowStartTime).to(r.windowEndTime),
});
```

---

## Time Range Options Pattern

Shift time ranges for different lookback periods:

```typescript
const data = query.read(dataset, {
    timeRangeOptions: {
        timeRange: (r) => r.shiftDays(-7),  // Look back 7 days
    },
});
```

---

## query.table() Pattern

Create inline lookup tables:

```typescript
import { DynamicSchema, column } from "@nitro/nitro";

const trendTypeSchema = new DynamicSchema({
    TrendType: column.string("None"),
    TrendTypeKey: column.long("None"),
});

const trendTypeLookup = query.table("TrendTypes", trendTypeSchema, [
    { TrendType: "RL1", TrendTypeKey: 1 },
    { TrendType: "RL7", TrendTypeKey: 7 },
    { TrendType: "RL28", TrendTypeKey: 28 },
]);
```

---

## Hybrid TypeScript + SCOPE String Literal Pattern

Combine TypeScript Transform input preparation with SCOPE string literals for complex data combining logic.

### Input Preparation Function

Export a function that prepares inputs using TypeScript Transforms:

```typescript
import { ScopeViewQuery, Parameters } from "@nitro/nitro";
import { getContractOrView } from "@alwaysOn/index";

// Function to prepare inputs for the SCOPE logic
export function MyCombineLogicInput<T extends Parameters>(query: ScopeViewQuery<T>) {
    // Read first data source with .select().named() chaining
    const DataSourceA = query
        .read(getContractOrView("MyViewA", 1))
        .toDynamic()
        .select(
            "Time",
            "UserId",
            "OMSTenantId",
            "FeatureName",
            "Application",
            // ... other columns
        )
        .named("DataSourceA");

    // Read second data source
    const DataSourceB = query
        .read(getContractOrView("MyViewB", 1))
        .toDynamic()
        .select(
            "Time",
            "UserId",
            "OMSTenantId",
            "FeatureName",
            // ... other columns
        )
        .named("DataSourceB");

    // Return all prepared inputs
    return {
        DataSourceA,
        DataSourceB,
    };
}
```

### SCOPE String Literal for Business Logic

Export a SCOPE string literal for the combining and transformation logic:

```typescript
export const MyCombineLogic: string = `
    // Add default columns to first source
    DataSourceA =
        SELECT
            *,
            "Unknown" AS Device_Type,
            "Unknown" AS PromptInvocation,
            "Unknown" AS ApplicationSurface
        FROM DataSourceA;

    // Add default columns to second source
    DataSourceB =
        SELECT
            *,
            "Unknown" AS PromptInvocation,
            "Unknown" AS ApplicationSurface
        FROM DataSourceB;

    // Combine all sources with InputDataSource for provenance tracking
    CombinedData = SELECT *, "DataSourceA" AS InputDataSource FROM DataSourceA
             UNION ALL BY NAME
             SELECT *, (string)null AS ExtraColumn, "DataSourceB" AS InputDataSource FROM DataSourceB;
`;
```

### Usage in ScopeView

Combine the input function and SCOPE literal in a ScopeView:

```typescript
import { ScopeView, ScopeViewQuery, Parameters, param } from "@nitro/nitro";
import { MyCombineLogicInput, MyCombineLogic } from "./MyCombineLogic";

class MyCombineParams extends Parameters {
    StartTime = param.dateTime();
    EndTime = param.dateTime();
}

export class MyCombineView extends ScopeView<CombinedSchema, MyCombineParams> {
    definition(query: ScopeViewQuery<MyCombineParams>) {
        // Get prepared inputs
        const inputs = MyCombineLogicInput(query);

        // Execute SCOPE with inputs
        const result = query.code(
            MyCombineLogic,
            inputs,
            { CombinedData: new CombinedSchema() }
        );

        return result.CombinedData;
    }
}
```

### Pattern Benefits

| Benefit | Description |
|---------|-------------|
| **Separation of concerns** | TypeScript handles input reading; SCOPE handles business logic |
| **Reusability** | Input function can be reused across multiple views |
| **Type safety** | TypeScript provides type checking for column selection |
| **Maintainability** | SCOPE string can be modified without changing input logic |
| **Testability** | Input preparation and business logic can be tested separately |

### Key Techniques

| Technique | Example | Purpose |
|-----------|---------|---------|
| `getContractOrView(name, version)` | `getContractOrView("MyView", 1)` | Dynamic view/contract selection |
| `.toDynamic().select().named()` | `.toDynamic().select("Col1", "Col2").named("Alias")` | Prepare typed input with SCOPE alias |
| `"Unknown" AS Column` | `"Unknown" AS Device_Type` | Add default literal column |
| `(string)null AS Column` | `(string)null AS ExtraColumn` | Add typed null column for schema padding |
| `"SourceName" AS InputDataSource` | `"DataSourceA" AS InputDataSource` | Track data provenance |
| `UNION ALL BY NAME` | Combine sources with different schemas | Schema-flexible union |

### InputDataSource Pattern for Data Provenance

Add an `InputDataSource` column to track which source each row came from:

```scope
// Track provenance for each data source
CombinedData = 
    SELECT *, "Desktop" AS InputDataSource FROM DesktopData
    UNION ALL BY NAME
    SELECT *, "Mobile" AS InputDataSource FROM MobileData
    UNION ALL BY NAME
    SELECT *, "Web" AS InputDataSource FROM WebData;

// Later, can filter by source
DesktopOnlyData = SELECT * FROM CombinedData WHERE InputDataSource == "Desktop";
```

### Null Column Casting Pattern

When unioning sources with different schemas, cast null to the correct type:

```scope
// Source A has MAACLicenseCategory, Source B doesn't
CombinedData =
    SELECT *, "SourceA" AS InputDataSource FROM SourceA  -- Has MAACLicenseCategory
    UNION ALL BY NAME
    SELECT *, (string)null AS MAACLicenseCategory, "SourceB" AS InputDataSource FROM SourceB;  -- Add null column
```

| Cast Pattern | SCOPE Syntax | Use Case |
|--------------|--------------|----------|
| String null | `(string)null AS Column` | Text columns |
| Long null | `(long?)null AS Column` | Numeric counters |
| DateTime null | `(DateTime?)null AS Column` | Date columns |
| Bool null | `(bool?)null AS Column` | Boolean flags |

---

## UDMComponentFactory.createUDMScopeView Pattern

Create UDM views with dimension joins and custom parameters:

```typescript
import {
    UDMComponentFactory,
    DerivedExtensionScopeViewQuery,
    UDMTransformDLLs,
} from "@labs/udm";
import { CommercialTenantV2, dimensions } from "@labs/udmcontracts";
import { ideasPath } from "@labs/ideas";
import { Parameters, param, Schedule, column, Schema } from "@nitro/nitro";
import { unionAllByName } from "@labs/alwayson/lib/src/PipelineBuilders/Common/functions";

// Define custom parameters
class TenantDerivedExtensionView_Params extends Parameters {
    StartTime = param.windowStartTime();
    EndTime = param.windowEndTime();
    TrendType = param.string({ defaultValue: "RL1, RL7, RL28", nullable: false });
    Attributes = param.string({ defaultValue: "", nullable: false });
}

// Define intermediate schema for processing
class withAllUpLongKey_schema extends BaseSchema {
    AllUpLongKey = column.long("None", { description: "AllUpLongKey" });
}

// Factory function to create UDM view
function createTenantUsageDerivedView(appName: string) {
    return UDMComponentFactory.createUDMScopeView(
        "DerivedExtension",      // UDM component type
        true,                    // Is public
        {
            name: `${appName}TenantUsageDerivedExtension`,
            version: 3,
            path: ideasPath.publish({
                category: "Usage",
                entity: "Tenant",
                audience: "Commercial",
                path: "UnifiedTenantExtension",
                assetName: "AllCopilotAppGroupsTenantUsage",
            }),
            schedule: MySchedule,
            references: [
                UDMTransformDLLs.DimensionLongKeyTransform[0],
                { library: "Microsoft.IDEAs.CoreData.Dimensions.dll", namespaces: [] },
                { library: "System.Data.HashFunction.MurmurHash.dll", namespaces: [] },
            ],
        },
        new OutputSchema(),           // Output schema
        new TenantDerivedExtensionView_Params(),  // Parameters
        (query: DerivedExtensionScopeViewQuery<TenantDerivedExtensionView_Params>) => {
            // View definition logic
            // ... (see conditional reading pattern below)
        },
        [
            // Dimension joins array
            {
                alias: "IDEASTrendType",
                joinKey: "TrendTypeKey",
                dimension: dimensions.IDEASTrendType_v1,
            },
            {
                alias: "IDEASProduct",
                joinKey: "ProductKey",
                dimension: dimensions.IDEASProduct_v1,
            },
            // ... additional dimension joins
        ]
    );
}

export const CopilotChat_TenantUsage_DerivedExtension = createTenantUsageDerivedView("CopilotChat");
```

### createUDMScopeView Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| Component type | string | `"DerivedExtension"`, `"PrimitiveExtension"`, etc. |
| Is public | boolean | Whether the view is publicly accessible |
| Config | object | Name, version, path, schedule, references |
| Output schema | Schema | Schema for the view output |
| Parameters | Parameters | Custom parameter class |
| Definition | function | View logic function |
| Dimension joins | array | Array of dimension join configurations |

---

## readPrimitiveDerivedExtension with Conditional Reading Pattern

Read multiple derived extension views with conditional execution based on parameters:

```typescript
(query: DerivedExtensionScopeViewQuery<TenantDerivedExtensionView_Params>) => {
    // Read RL1 data only if TrendType parameter contains "RL1"
    var PassThru_RL1 = query.readPrimitiveDerivedExtension(CopilotChat_PassThru_TU_RL1_WW_View, {
        condition: query.variables.TrendType.contains("RL1"),
    });
    
    // Read RL7 data only if TrendType parameter contains "RL7"
    var PassThru_RL7 = query.readPrimitiveDerivedExtension(CopilotChat_PassThru_TU_RL7_WW_View, {
        condition: query.variables.TrendType.contains("RL7"),
    });
    
    // Read RL28 data only if TrendType parameter contains "RL28"
    var PassThru_RL28 = query.readPrimitiveDerivedExtension(CopilotChat_PassThru_TU_RL28_WW_View, {
        condition: query.variables.TrendType.contains("RL28"),
    });

    // Read reporting views with same conditions
    var Rept_RL1 = query.readPrimitiveDerivedExtension(Rept_TU_RL1_WW_View, { 
        condition: query.variables.TrendType.contains("RL1") 
    });
    var Rept_RL7 = query.readPrimitiveDerivedExtension(Rept_TU_RL7_WW_View, { 
        condition: query.variables.TrendType.contains("RL7") 
    });
    var Rept_RL28 = query.readPrimitiveDerivedExtension(Rept_TU_RL28_WW_View, {
        condition: query.variables.TrendType.contains("RL28"),
    });

    // Union all sources using unionAllByName
    var result = unionAllByName(PassThru_RL1.toDynamic(), PassThru_RL7.toDynamic());
    result = unionAllByName(result.toDynamic(), PassThru_RL28.toDynamic());
    result = unionAllByName(result.toDynamic(), Rept_RL1.toDynamic());
    result = unionAllByName(result.toDynamic(), Rept_RL7.toDynamic());
    result = unionAllByName(result.toDynamic(), Rept_RL28.toDynamic());

    return result;
}
```

### Conditional Reading Benefits

| Benefit | Description |
|---------|-------------|
| **Performance** | Skip reads for data not requested by parameter |
| **Flexibility** | Single view supports multiple TrendType combinations |
| **Composability** | Union results from multiple conditional sources |

---

## applyUDMTransform for Dimension Key Transformation Pattern

Apply UDM transforms to convert dimension values to long keys:

```typescript
// Define extended schema with AllUpLongKey
class withAllUpLongKey_schema extends BaseSchema {
    AllUpLongKey = column.long("None", { description: "AllUpLongKey for dimension filtering" });
}

// Apply DimensionLongKeyTransform
var result_withLongKey = query.applyUDMTransform(
    "DimensionLongKeyTransform",           // Transform name
    { convertValues: { AllUpLongKey: "AllUp" } },  // Configuration: map AllUp to AllUpLongKey
    result.toDynamic(),                    // Input data
    new withAllUpLongKey_schema(),         // Output schema
    "result_withLongKey"                   // Variable name
);
```

### applyUDMTransform Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| Transform name | string | Name of the UDM transform (e.g., `"DimensionLongKeyTransform"`) |
| Config | object | Transform-specific configuration |
| Input | Transform | Input data to transform |
| Output schema | Schema | Schema including the transformed columns |
| Variable name | string | SCOPE variable name for the output |

### DimensionLongKeyTransform Use Cases

| Config Pattern | Description |
|----------------|-------------|
| `{ convertValues: { AllUpLongKey: "AllUp" } }` | Convert literal "AllUp" to its long key |
| `{ convertValues: { ProductKey: "ProductName" } }` | Convert product name column to key |

---

## Dynamic Dimension Filtering with query.variables Pattern

Filter data dynamically based on view parameters and AllUp long keys:

```typescript
var result_final = result_withLongKey
    .toDynamic()
    // Filter out rows with null/empty tenant ID
    .where((cols) => cols.string("OMSTenantId").isNullOrEmpty().not())
    // Dynamic dimension filtering based on Attributes parameter
    .where((cols) =>
        // If "AppPlatformKey" is in Attributes, include all values
        // Otherwise, only include rows where AppPlatformKey equals AllUpLongKey
        query.variables.Attributes.contains("AppPlatformKey")
            .or(cols.long("AppPlatformKey").eq(cols.long("AllUpLongKey")))
            // Chain for each dimension
            .and(query.variables.Attributes.contains("OSKey")
                .or(cols.long("OSKey").eq(cols.long("AllUpLongKey"))))
            .and(query.variables.Attributes.contains("DeviceTypeKey")
                .or(cols.long("DeviceTypeKey").eq(cols.long("AllUpLongKey"))))
            .and(query.variables.Attributes.contains("HostApplicationKey")
                .or(cols.long("HostApplicationKey").eq(cols.long("AllUpLongKey"))))
            .and(query.variables.Attributes.contains("FeatureKey")
                .or(cols.long("FeatureKey").eq(cols.long("AllUpLongKey"))))
            .and(query.variables.Attributes.contains("FeatureEntryPointKey")
                .or(cols.long("FeatureEntryPointKey").eq(cols.long("AllUpLongKey"))))
            .and(query.variables.Attributes.contains("ExperienceTypeKey")
                .or(cols.long("ExperienceTypeKey").eq(cols.long("AllUpLongKey"))))
            .and(query.variables.Attributes.contains("LicenseModelKey")
                .or(cols.long("LicenseModelKey").eq(cols.long("AllUpLongKey"))))
    );
```

### Dynamic Filtering Logic

| Pattern | Description | When Attributes Contains |
|---------|-------------|--------------------------|
| `contains("DimKey").or(eq(AllUpLongKey))` | Include all if in Attributes, else only AllUp | "DimKey" → all values; else → only AllUp rows |
| `.and()` chain | Combine multiple dimension filters | Multiple dimensions |

### Use Case

This pattern enables a single view to support:
- **Full breakdown**: `Attributes: "AppPlatformKey, OSKey, FeatureKey"` → Returns granular data
- **Summary only**: `Attributes: ""` → Returns only AllUp aggregated rows

---

## Comprehensive Dimension Join Configuration Pattern

Configure multiple dimension joins for UDM views:

```typescript
const dimensionJoins = [
    {
        alias: "IDEASTrendType",
        joinKey: "TrendTypeKey",
        dimension: dimensions.IDEASTrendType_v1,
    },
    {
        alias: "IDEASProduct",
        joinKey: "ProductKey",
        dimension: dimensions.IDEASProduct_v1,
    },
    {
        alias: "IDEASAppPlatform",
        joinKey: "AppPlatformKey",
        dimension: dimensions.IDEASAppPlatform_v2,
    },
    {
        alias: "IDEASClientOS",
        joinKey: "OSKey",
        dimension: dimensions.IDEASClientOS_v2,
    },
    {
        alias: "IDEASDeviceType",
        joinKey: "DeviceTypeKey",
        dimension: dimensions.IDEASDeviceType_v2,
    },
    {
        alias: "IDEASHostApplication",
        joinKey: "HostApplicationKey",
        dimension: dimensions.IDEASProduct_v1,  // Can reuse dimension for different alias
    },
    {
        alias: "IDEASFeature",
        joinKey: "FeatureKey",
        dimension: dimensions.IDEASFeature_v1,
    },
    {
        alias: "IDEASFeatureEntryPoint",
        joinKey: "FeatureEntryPointKey",
        dimension: dimensions.IDEASFeatureEntryPoint_v1,
    },
    {
        alias: "IDEASLicenseModel",
        joinKey: "LicenseModelKey",
        dimension: dimensions.IDEASLicenseModel_v1,
    },
    {
        alias: "IDEASExperienceType",
        joinKey: "ExperienceTypeKey",
        dimension: dimensions.IDEASExperienceType_v1,
    },
];
```

### Dimension Join Configuration Fields

| Field | Type | Description | Example |
|-------|------|-------------|---------|
| `alias` | string | SQL alias for the joined dimension | `"IDEASProduct"` |
| `joinKey` | string | Column name in data that contains the dimension key | `"ProductKey"` |
| `dimension` | Dimension | Dimension contract from `@labs/udmcontracts` | `dimensions.IDEASProduct_v1` |

### Common Dimension Contracts

| Contract | Description | Key Column Suffix |
|----------|-------------|-------------------|
| `dimensions.IDEASProduct_v1` | Product/Application dimension | `ProductKey` |
| `dimensions.IDEASAppPlatform_v2` | Platform (Web, Desktop, Mobile) | `AppPlatformKey` |
| `dimensions.IDEASClientOS_v2` | Operating system | `OSKey`, `ClientOSKey` |
| `dimensions.IDEASDeviceType_v2` | Device type | `DeviceTypeKey` |
| `dimensions.IDEASFeature_v1` | Feature dimension | `FeatureKey` |
| `dimensions.IDEASFeatureEntryPoint_v1` | Entry point dimension | `FeatureEntryPointKey` |
| `dimensions.IDEASLicenseModel_v1` | License model | `LicenseModelKey` |
| `dimensions.IDEASTrendType_v1` | Trend type (RL1/RL7/RL28) | `TrendTypeKey` |
| `dimensions.IDEASExperienceType_v1` | Experience type | `ExperienceTypeKey` |
