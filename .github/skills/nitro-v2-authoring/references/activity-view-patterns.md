# Activity and View Patterns

Patterns for creating ScopeActivity, ScopeView, and related components in Nitro V2.

---

## UDM Component Factory Patterns

### Creating Scope Activities

```typescript
import { UDMComponentFactory, DerivedExtensionScopeActivityQuery } from "@labs/udm";

const MyActivity = UDMComponentFactory.createUDMScopeActivity(
    "DerivedExtension",
    { 
        name: "MyApp_Activity", 
        tokens: 370,
        jobPriority: 91
    },
    (query: DerivedExtensionScopeActivityQuery) => {
        const data = query
            .readProfile(CommercialUserV3)
            .withOutcomeExtension("MyOutcomeExtension", {
                timeRange: (r) => r.from(query.variables.windowStartTime)
                                   .to(query.variables.windowEndTime.addMinutes(-1)),
            })
            .withArgs({
                MyOutcomeExtension_v3_OutcomeSelection: [1, 2, 3],
                MyOutcomeExtension_v3_Attributes: "Attribute1,Attribute2",
            })
            .select("Column1", "Column2");
        
        return query.write(data, MyOutputDataset);
    }
);
```

### Reading Profiles with Extensions

```typescript
const enrichedData = query
    .readProfile(CommercialUserV3)
    .withOutcomeExtension("UserActiveV3", {
        timeRange: (r) => r.from(query.variables.windowStartTime)
                           .to(query.variables.windowEndTime.addMinutes(-1)),
    })
    .withArgs({
        UserActiveV3_v3_OutcomeSelection: [1, 2, 3],
        UserActiveV3_v3_Attributes: "Attr1,Attr2",
        UserActiveV3_v3_ProcessDimensionAllUp: true,
        UserActiveV3_v3_ApplicationList: "App1,App2",
    })
    .select("UserActiveV3_v3_OutcomeId", "UserActiveV3_v3_UserId")
    .rename({
        UserActiveV3_v3_OutcomeId: "OutcomeId",
        UserActiveV3_v3_UserId: "UserId",
    });
```

---

## ScopeActivity Class Pattern

Create reusable activity classes by extending `ScopeActivity`:

```typescript
import { ScopeActivity, ScopeActivityQuery } from "@nitro/nitro";

class MyActivity extends ScopeActivity {
    constructor() {
        super({
            name: "My_Activity_Name",
            tokens: 200,
            references: [
                { 
                    library: "Internal.IDEAs.DBScorecard.UsageProfile.dll", 
                    namespaces: ["Internal.IDEAs.DBScorecard.UsageProfile.Processors"] 
                },
            ],
            retryPolicy: {
                max: 3,
                retryIntervalInSeconds: 60,
            },
        });
    }

    definition(query: ScopeActivityQuery): void {
        var inputData = query
            .read(InputContracts.MyData)
            .withArgs({ OutcomeSelection: [24], Attributes: "App,OS" })
            .select("UserId", "OMSTenantId", "ActionCount");

        var result = query.code(
            `output = SELECT * FROM inputData;`,
            { inputData: inputData },
            { output: OutputDataset.schema }
        );

        query.write(result.output, OutputDataset);
    }
}

export const MyActivity_Act = new MyActivity();
```

### Activity Configuration Options

| Option | Description | Example |
|--------|-------------|---------|
| `name` | Activity name | `"Tnt_Daily_M365CopilotDAB_FP_Act"` |
| `tokens` | Resource tokens | `200`, `370` |
| `references` | DLL references for SCOPE | Array of library/namespace objects |
| `retryPolicy.max` | Max retry attempts | `3` |
| `retryPolicy.retryIntervalInSeconds` | Seconds between retries | `60` |

---

## ScopeView Class Pattern

Create views by extending `ScopeView<Schema, Parameters>`:

```typescript
import { DynamicSchema, param, Parameters, ScopeView, ScopeViewQuery, TransformReturnType } from "@nitro/nitro";

class MyViewParams extends Parameters {
    HistoryDate = param.snapshotTime();
}

export class MyWWView extends ScopeView<DynamicSchema, MyViewParams> {
    readonly schema: DynamicSchema;
    
    constructor(
        private readonly props: MyProperties,
        private readonly isFast: boolean,
        mergeDatasets: { ROW: MyDataset; EUDB: MyDataset },
    ) {
        const schema = mergeDatasets.ROW.schema;
        const name = `${props.productName}_TenantUsageMetrics_Int_WW${isFast ? "_Fast" : ""}`;
        
        super(
            {
                name: name,
                fileName: `../../pipelines/${props.productName}/${name}.view`,
                version: props.version,
                path: ideasPath.publish({
                    category: "Usage",
                    entity: "Tenant",
                    audience: "Commercial",
                    path: "UsageMetrics",
                    assetName: props.productName,
                }),
                schedule: schedule.daily(props.pipelineSettings.pipelineStartDate),
                export: false,
                monitoring: props.pipelineSettings.monitoringEnabled
                    ? {
                          sla: props.pipelineSettings.sla,
                          alert: { icm: { severity: 3 } },
                          startTime: props.pipelineSettings.monitorStartDate,
                      }
                    : undefined,
            },
            schema,
            new MyViewParams()
        );
        this.schema = schema;
    }

    definition(query: ScopeViewQuery<MyViewParams>): TransformReturnType<DynamicSchema> {
        // View logic here
    }
}
```

### ScopeView Configuration Options

| Option | Description | Example |
|--------|-------------|---------|
| `name` | View name | `"CopilotExt_TenantUsageMetrics_Int_WW"` |
| `fileName` | Relative file path | `"../../pipelines/CopilotExt/view.view"` |
| `version` | Version number | `3` |
| `path` | IDEAs publish path | `ideasPath.publish({...})` |
| `schedule` | Run schedule | `schedule.daily(startDate)` |
| `export` | Whether to export | `true`, `false` |
| `monitoring` | Monitoring config | See below |

---

## View Monitoring Configuration Pattern

```typescript
monitoring: props.pipelineSettings.monitoringEnabled
    ? {
          sla: isFast 
              ? props.pipelineSettings.fastSla!
              : props.pipelineSettings.sla,
          alert: { 
              icm: { severity: 3 } 
          },
          startTime: props.pipelineSettings.monitorStartDate,
      }
    : undefined
```

### ICM Severity Levels

| Severity | Description |
|----------|-------------|
| `1` | Critical - immediate attention required |
| `2` | High - urgent but not critical |
| `3` | Medium - standard priority |
| `4` | Low - informational |

---

## WW (Worldwide) Merge View Pattern

Create views that merge data from ROW and EUDB partitions:

```typescript
export class MyWWView extends ScopeView<DynamicSchema, MyViewParams> {
    readonly mergeDatasets: { ROW: MyDataset; EUDB: MyDataset };

    definition(query: ScopeViewQuery<MyViewParams>): TransformReturnType<DynamicSchema> {
        // Read from both partitions
        const rowData = query.read(this.mergeDatasets.ROW);
        const euData = query.read(this.mergeDatasets.EUDB);
        
        // Union the data
        const combined = unionAllByName(rowData.toDynamic(), euData.toDynamic());
        
        return combined;
    }
}
```

---

## query.read() from PLS Contracts Pattern

```typescript
import { PLSUsageFull1Contracts } from "@labs/datacontracts";

var userActive = query
    .read(PLSUsageFull1Contracts.M365CopilotCommercialUserActive_Fast_v1)
    .withArgs({
        OutcomeSelection: [24],
        Attributes: "Application,OS_Name,App_Platform,FeatureName",
    })
    .select("OutcomeId", "UserId", "OMSTenantId", "ActionCount")
    .rename({
        App_Platform: "Platform",
        OS_Name: "OS",
    });
```

### Common PLS Contracts

| Contract | Description |
|----------|-------------|
| `PLSUsageFull1Contracts.M365CopilotCommercialUserActive_Fast_v1` | M365 Copilot user active |
| `PLSUsageFull1Contracts.M365CopilotCommercialFeatureActions_Fast_v1` | Feature actions |
| `PLSCoreDataCommercialContracts.*` | Core commercial data |

---

## Parameterized Activity Factory Pattern

Create multiple similar activities using a factory:

```typescript
function createTenantUsageActivity(
    appName: string,
    category: string,
    rollingWindow: 1 | 7 | 28,
    inputDataset: StructuredStream<unknown>,
    outputDataset: StructuredStream<unknown>
) {
    return UDMComponentFactory.createUDMScopeActivity(
        "DerivedExtension",
        {
            name: `${appName}_${category}_TU_RL${rollingWindow}`,
            tokens: 370,
            jobPriority: 91,
        },
        (query: DerivedExtensionScopeActivityQuery) => {
            const data = query.read(inputDataset)
                .select("OMSTenantId", "ProductKey", "UserCount");
            return query.write(data, outputDataset);
        }
    );
}

// Create multiple activities
export const PassThru_RL1 = createTenantUsageActivity("MyApp", "PassThru", 1, Input_RL1, Output_RL1);
export const PassThru_RL7 = createTenantUsageActivity("MyApp", "PassThru", 7, Input_RL7, Output_RL7);
```

---

## CustomLinqFactory Pattern

LINQ-style aggregation functions for SCOPE:

```typescript
import { CustomLinqFactory } from "@labs/udm";

const { ScopeArrayCreate, ScopeMapCreate, ArrayAgg, Sum, CountDistinct } = CustomLinqFactory;

// Sum aggregation
Sum("ActionCount").as("TotalActions")

// Count distinct
CountDistinct("UserId").as("UserCount")

// Array aggregation with LINQ chain
ScopeArrayCreate(
    "<DateTime>", 
    ArrayAgg("DailyDates")
        .SelectMany("subArray => subArray")
        .Distinct()
        .ToArray()
).as("AllUniqueDates")
```

---

## query.linqTransform() Pattern

For complex LINQ-based aggregations:

```typescript
const result = query.linqTransform(
    inputData,
    outputSchema,
    "TransformName",
    [
        Sum("ActionCount").as("TotalActions"),
        CountDistinct("UserId").as("UniqueUsers"),
    ],
    ["OMSTenantId", "ProductKey"]  // GroupBy columns
);
```

---

## schedule.daily() Shorthand Pattern

```typescript
import { schedule, dateTime } from "@nitro/nitro";

// Shorthand
const PipelineSchedule = schedule.daily(dateTime.utc(2025, 11, 3));

// Equivalent to:
// const PipelineSchedule = new Schedule("Day", 1, dateTime.utc(2025, 11, 3));
```

### Available Schedule Shorthands

| Method | Description |
|--------|-------------|
| `schedule.daily(date)` | Daily schedule |
| `schedule.hourly(date)` | Hourly schedule |
| `duration.fromHours(n)` | Duration helper |
| `duration.fromDays(n)` | Duration helper |

---

## ScopeView with DynamicSchema and Reusable TransformUnits

Create ScopeViews that use `DynamicSchema` and chain reusable `TransformUnit` components for modular, maintainable transforms.

### Pattern: Modular ScopeView with Chained TransformUnits

```typescript
import * as path from "path";
import { ideasPath } from "@labs/ideas";
import { DynamicSchema, ScopeView, ScopeViewQuery, dateTime, duration, lang, schedule, Parameters, param } from "@nitro/nitro";
import workspace from "@workspace";

// Import reusable transforms
import { enrichTransform1 } from "./ReusableTransforms/enrichTransform1";
import { enrichTransform2 } from "./ReusableTransforms/enrichTransform2";
import { createOutputSchema } from "./OutputSchema";

// Define parameters for the view
export class MyViewParams extends Parameters {
    StartTime = param.windowStartTime();
    EndTime = param.windowEndTime();
}

export class MyModularView extends ScopeView<DynamicSchema, MyViewParams> {
    constructor() {
        super(
            {
                name: "MyModularView",
                version: 1,
                path: ideasPath.publish({
                    category: "Usage",
                    entity: "User",
                    audience: "Neutral",
                    path: "Actions",
                    assetName: "MyDataset",
                }),
                schedule: schedule.daily(dateTime.utc(2026, 1, 20)),
                references: [
                    "My.Helper.Dll",
                    "Another.Dependency.dll",
                ],
                delay: duration.from(0, 0, 0, 1),
            },
            createOutputSchema(),
            new MyViewParams()
        );
    }

    definition(query: ScopeViewQuery<MyViewParams>) {
        // Step 1: Read source data
        const sourceData = query.read(sourceActivity);

        // Step 2: Apply first enrichment transform
        const enriched1 = enrichTransform1.transform(query, sourceData).named("enriched1");

        // Step 3: Add computed columns using withColumns
        const withAddedCols = enriched1.withColumns((c, l) => ({
            NewColumn1: l.int.nullableDefaultValue,
            NewColumn2: l.string.literal("default"),
        }));

        // Step 4: Apply second enrichment transform
        const enriched2 = enrichTransform2.transform(query, withAddedCols);

        return enriched2.toDynamic();
    }
}

export const myModularView = new MyModularView();
workspace.add(myModularView, ["ROW", "EUDB"]);
```

### Key Pattern Elements

| Element | Purpose |
|---------|---------|
| `DynamicSchema` | Use when output schema is computed dynamically |
| `createOutputSchema()` | Factory function for schema creation |
| `transform.transform(query, input)` | Apply reusable TransformUnit |
| `.named("alias")` | Name intermediate transforms for debugging |
| `ideasPath.publish({...})` | Define IDEAs publishing path |
| `references: [...]` | DLL references for SCOPE runtime |

### IDEAs Publish Path Options

```typescript
path: ideasPath.publish({
    category: "Usage",       // Category: "Usage", "Adoption", "Health", etc.
    entity: "User",          // Entity type: "User", "Tenant", "Device"
    audience: "Neutral",     // Audience: "Neutral", "Commercial", "Consumer"
    path: "Actions",         // Sub-path
    assetName: "MyDataset",  // Asset name
})
```

---

## workspace.dev() Test Plan Pattern

Define comprehensive test plans with multiple entities, time ranges, and partitions:

```typescript
import * as path from "path";

// Only run when file is executed directly
if (path.resolve(process.argv[1]) === __filename) {
    workspace.dev((env) => {
        // Scaffold for development
        env.scaffold(myView, "ROW");
        env.scaffold(myView, "EUDB");

        // Define test plan with multiple entities
        env.test("MyTestPlan", [
            {
                entity: myView,
                startTime: dateTime.utc(2026, 1, 15),
                endTime: dateTime.utc(2026, 1, 16),
                partitions: ["ROW"],
            },
            {
                entity: dependencyConnector,
                startTime: dateTime.utc(2026, 1, 15),
                endTime: dateTime.utc(2026, 1, 16),
                partitions: ["ROW"],
            },
            {
                entity: anotherDependency,
                startTime: dateTime.utc(2026, 1, 15),
                endTime: dateTime.utc(2026, 1, 16),
                partitions: ["ROW"],
            },
        ]);
    });
}
```

### Test Plan Configuration Options

| Option | Description | Example |
|--------|-------------|---------|
| `entity` | The pipeline/view/activity to test | `myView`, `myPipeline` |
| `startTime` | Window start time | `dateTime.utc(2026, 1, 15)` |
| `endTime` | Window end time | `dateTime.utc(2026, 1, 16)` |
| `partitions` | Partition list | `["ROW"]`, `["ROW", "EUDB"]` |

### Best Practice: File-Level Guard

Use the `if (path.resolve(process.argv[1]) === __filename)` pattern to ensure test code only runs when the file is executed directly, not when imported as a module.

---

## Chaining Multiple TransformUnits Pattern

Chain multiple TransformUnits to create modular data enrichment pipelines:

```typescript
import { cudEnrichTransform } from "./transforms/cudEnrichTransform";
import { profileEnrichTransformUnit } from "./transforms/profileEnrichTransformUnit";
import { inferSATTransform } from "./transforms/inferSATTransform";

definition(query: ScopeViewQuery<MyParams>) {
    // Step 1: Read base data
    const baseData = query.read(sourceActivity);

    // Step 2: Apply CUD enrichment (adds SurfaceName, ChatFTRType, etc.)
    const cudEnriched = cudEnrichTransform.transform(query, baseData).named("cudEnriched");

    // Step 3: Add additional columns
    const withThumbsCols = cudEnriched.withColumns((c, l) => ({
        ThumbsUpCount: l.int.nullableDefaultValue,
        ThumbsDownCount: l.int.nullableDefaultValue,
    }));

    // Step 4: Apply profile enrichment (adds Audience, LicenseModel, IsTest, etc.)
    const profileEnriched = profileEnrichTransformUnit.transform(query, withThumbsCols);

    // Step 5: Apply SAT inference transform
    const finalResult = inferSATTransform.transform(query, profileEnriched);

    return finalResult.toDynamic();
}
```

### Transform Chain Benefits

| Benefit | Description |
|---------|-------------|
| **Modularity** | Each transform is independent and reusable |
| **Testability** | Transforms can be unit tested in isolation |
| **Maintainability** | Changes to one transform don't affect others |
| **Readability** | Clear data flow through named steps |
| **Reusability** | Same transforms can be used across multiple views |
