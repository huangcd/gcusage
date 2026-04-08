# Metrics Pipeline Patterns

Complete end-to-end patterns for building metrics pipelines in Nitro V2.

---

## Complete Metrics Pipeline Pattern

A metrics pipeline typically includes these components in order:

| Component | Class | Purpose |
|-----------|-------|---------|
| **Schema** | `class XxxSchema extends Schema` | Define typed columns |
| **Dataset** | `class XxxDataset extends StructuredStream<Schema>` | Storage location |
| **View** | `class XxxView extends ScopeView<Schema, Params>` | Data consumption API |
| **Activity** | `class XxxActivity extends ScopeActivity` | Processing logic |
| **Pipeline** | `class XxxPipeline extends TumblingWindowPipeline` | Orchestration |

---

## Schema Class Pattern

Define typed columns by extending `Schema`:

```typescript
import { Schema, column } from "@nitro/nitro";

export class CopilotPaidSubscriber_Dataset_Schema extends Schema {
    Date = column.dateTime("None", {
        description: "The date of the sstream",
        nullable: true,
    });
    AreaID = column.short("None", {
        description: "The area ID the user belongs to",
        nullable: true,
    });
    LicenseModelKey = column.long("None", {
        description: "Dimension key for the license model",
        nullable: true,
    });
    ConsumerSubsProductSkuKey = column.long("None", {
        description: "Dimension key for consumer subscription product SKU",
        nullable: true,
    });
    M365PaidAISubscribers = column.long("None", {
        description: "Number of users enabled for M365 Copilot license",
        nullable: true,
    });
}
```

### Key Points
- Extend `Schema` class for type safety
- Use `column.*` methods for each column type
- Always include `description` for documentation
- Mark dimension columns with suffix `*Key` (e.g., `LicenseModelKey`)
- Set `nullable: true` for optional columns

---

## StructuredStream Dataset Pattern

Create dataset with clustering configuration:

```typescript
import { StructuredStream } from "@nitro/nitro";
import { ideasPath } from "@labs/ideas";

export class CopilotPaidSubscriber_Dataset extends StructuredStream<CopilotPaidSubscriber_Dataset_Schema> {
    constructor() {
        super(
            {
                name: "CopilotPaidSubscriber_Dtst",
                version: 1,
                path: ideasPath.publish({
                    category: "Profiles",
                    entity: "User",
                    audience: "Consumer",
                    path: "Metrics",
                    assetName: "CopilotPaidSubscriber",
                }),
                gdprTags: (g) => g.asset.nonPersonal,
                expiryTimeInDays: 540,
                clusteredBy: [
                    {
                        name: "AreaID",
                        direction: "asc",
                    },
                ],
            },
            new CopilotPaidSubscriber_Dataset_Schema(),
        );
    }
}

export const copilotPaidSubscriber_Dataset = new CopilotPaidSubscriber_Dataset();
```

### ClusteredBy Configuration

| Option | Type | Description |
|--------|------|-------------|
| `name` | `string` | Column name to cluster by |
| `direction` | `"asc"` \| `"desc"` | Sort direction |

---

## ScopeView with Parameters Pattern

Create view with window time parameters:

```typescript
import { param, Parameters, ScopeView, ScopeViewQuery, TransformReturnType } from "@nitro/nitro";

class CopilotPaidSubscriber_Int_Parameters extends Parameters {
    StartDate = param.windowStartTime();
    EndDate = param.windowEndTime();
}

class CopilotPaidSubscriberIntView extends ScopeView<
    CopilotPaidSubscriber_Dataset_Schema, 
    CopilotPaidSubscriber_Int_Parameters
> {
    constructor() {
        super(
            {
                name: "CopilotPaidSubscriber_Int",
                version: 1,
                path: ideasPath.publish({
                    category: "Profiles",
                    entity: "User",
                    audience: "Consumer",
                    path: "Metrics",
                    assetName: "CopilotPaidSubscriber",
                }),
                export: true,
                schedule: startDate,
            },
            new CopilotPaidSubscriber_Dataset_Schema(),
            new CopilotPaidSubscriber_Int_Parameters(),
        );
    }

    definition(query: ScopeViewQuery<CopilotPaidSubscriber_Int_Parameters>): TransformReturnType<CopilotPaidSubscriber_Dataset_Schema> {
        return query.read(copilotPaidSubscriber_Dataset);
    }
}

export const CopilotPaidSubscriber_Int = new CopilotPaidSubscriberIntView();
```

### View Parameter Types

| Parameter | Method | Description |
|-----------|--------|-------------|
| Window Start | `param.windowStartTime()` | Pipeline window start |
| Window End | `param.windowEndTime()` | Pipeline window end |
| Snapshot | `param.snapshotTime()` | Historical snapshot time |

---

## ScopeActivity with Inline SCOPE Pattern

Create activity with embedded SCOPE query:

```typescript
import { ScopeActivity, ScopeActivityQuery } from "@nitro/nitro";
import { PLSCoreDataCommercialContracts, PLSFieldMetricsContracts } from "@labs/datacontracts";

export class CopilotPaidSubscriber_Act extends ScopeActivity {
    constructor() {
        super({
            name: "CopilotPaidSubscriber_Act",
            fileName: "CopilotPaidSubscriber_Act.script",
            tokens: 30,
            jobPriority: 95,
            references: [
                { library: "Internal.IDEAs.DBScorecard.UsageProfile.dll" },
                { library: "Microsoft.IDEAs.CoreData.Dimensions.dll" },
                { library: "System.Data.HashFunction.MurmurHash.dll" },
                { library: "System.Data.HashFunction.Interfaces.dll" },
                { library: "System.Data.HashFunction.Core.dll" },
            ],
        });
    }

    definition(query: ScopeActivityQuery): void {
        var result = query.code(
            scope,
            {
                // Input mappings: SCOPE variable name -> TypeScript data source
                GeoHierarchyView: query
                    .read(PLSCoreDataCommercialContracts.GeoHierarchyView_v1, {})
                    .select("AreaID", "AreaName", "ISOCountryShortCode", "CountryID"),
                SubscriberLifeCycleM365: query
                    .read(PLSFieldMetricsContracts.SubscriberLifeCycleM365_v1, {
                        timeRange: (r) => r.from(r.windowStartTime.addDays(0)).to(r.windowStartTime.addDays(1)),
                    })
                    .select("PurchaserUserPuid", "OfferKey", "IsActiveCurrent", "ProductSkuKey"),
            },
            {
                // Output mappings: SCOPE variable name -> output schema
                Output: copilotPaidSubscriber_Dataset.schema,
            },
        );
        query.write(result.Output, copilotPaidSubscriber_Dataset);
    }
}
```

### query.code() Signature

```typescript
query.code(
    scopeScript: string,           // Inline SCOPE code
    inputs: { [name: string]: DataInterface<T> },   // Input data mappings
    outputs: { [name: string]: Schema }              // Output schema mappings
): { [name: string]: DataInterface<T> }              // Output results
```

### Activity Configuration Options

| Option | Type | Description |
|--------|------|-------------|
| `name` | `string` | Activity identifier |
| `fileName` | `string` | Output script filename |
| `tokens` | `number` | Resource allocation (higher = more resources) |
| `jobPriority` | `number` | Priority (95+ for critical) |
| `references` | `array` | Required DLL libraries |

---

## Inline SCOPE Query Pattern

Write SCOPE directly in TypeScript:

```typescript
const scope = `
USING Internal.IDEAs.DBScorecard.UsageProfile;

//Get subscription data
SubscriberLifeCycle =
    SELECT *
    FROM SubscriberLifeCycleM365;
    
AllSubs =
    SELECT
        a.PurchaserUserPuid.ToLower() AS UserId,
        b.PaymentModel == "Free" AND b.PaymentSubModel == "Trial" AND a.IsActiveCurrent == 1 ? "Trial" :
        b.PaymentModel == "Paid" AND a.IsActiveCurrent == 1 ? "Paid" : "Free" AS LicenseModel,
        g.AreaID
    FROM SubscriberLifeCycle AS a
        LEFT OUTER JOIN CuratedOffer AS b ON a.OfferKey == b.OfferKey
        LEFT OUTER JOIN GeoHierarchyView AS g ON a.CountryID == g.CountryID;

/////////////////////////////////////////////////////////////////////////////////////////////////// Enrich data with AllUp values
[PARTITION = (PARTITIONCOUNT = 1250)]
Subscribers =
    PROCESS Subscribers
    USING DimensionAllUpProcessor("LicenseModel,SubcriptionProductCombination");

/////////////////////////////////////////////////////////////////////////////////////////////////// Output
Output =
    SELECT @windowStart AS Date,
        AreaID,
        Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey(LicenseModel) AS LicenseModelKey,
        COUNT(DISTINCT (IsTotalSubscriber ? UserId : null)) AS M365PaidAISubscribers
    FROM Subscribers;
`;
```

### Inline SCOPE Best Practices

| Practice | Description |
|----------|-------------|
| Use `USING` directives | Import required namespaces at top |
| Comment sections | Use `///` for major section dividers |
| Use PARTITION hints | `[PARTITION = (PARTITIONCOUNT = n)]` for parallelism |
| Match variable names | Input/output names must match query.code() mappings |

---

## TumblingWindowPipeline with Monitoring Pattern

Create pipeline with ICM alerting:

```typescript
import { TumblingWindowPipeline, schedule, duration, dateTime } from "@nitro/nitro";

const startDate = schedule.daily(dateTime.utc(2025, 10, 15));

export class CopilotPaidSubscriber_Pipe extends TumblingWindowPipeline {
    readonly activity: CopilotPaidSubscriber_Act;
    
    constructor() {
        const activity = new CopilotPaidSubscriber_Act();
        super(
            {
                name: "CopilotPaidSubscriber_Pipe",
                monitoring: {
                    active: true,
                    alert: {
                        attempts: 10,
                        icm: {
                            severity: 3,
                        },
                    },
                },
                schedule: startDate,
                delay: duration.fromDays(4),
                concurrency: { maxRuns: 5, maxQueued: 5 },
                retryPolicy: { max: 10, retryIntervalInSeconds: 600 },
                active: true,
            },
            [activity],
        );
        this.activity = activity;
    }
}
```

### Pipeline Monitoring Options

| Option | Type | Description |
|--------|------|-------------|
| `monitoring.active` | `boolean` | Enable monitoring |
| `monitoring.alert.attempts` | `number` | Failures before alerting |
| `monitoring.alert.icm.severity` | `1-4` | ICM ticket severity |
| `delay` | `Duration` | Wait time before pipeline runs |
| `retryPolicy.max` | `number` | Max retry attempts |
| `retryPolicy.retryIntervalInSeconds` | `number` | Seconds between retries |

### ICM Severity Levels

| Severity | Description | Response Time |
|----------|-------------|---------------|
| `1` | Critical - Immediate action | 15 min |
| `2` | High - Urgent attention | 1 hour |
| `3` | Medium - Standard priority | 4 hours |
| `4` | Low - Informational | 1 day |

---

## Workspace Registration Pattern

Register pipeline and view with workspace:

```typescript
import workspace from "@workspace";

const pipeline = new CopilotPaidSubscriber_Pipe();

// Register for production deployment
workspace.add(pipeline, ["ROW"]);
workspace.add(CopilotPaidSubscriber_Int, ["ROW"]);

// Register for scaffolding/testing
workspace.dev((t) => {
    t.scaffold(CopilotPaidSubscriber_Int, "ROW");
});
```

### Registration Methods

| Method | Purpose | Example |
|--------|---------|---------|
| `workspace.add(entity, partitions)` | Production deployment | `workspace.add(Pipeline, ["ROW", "EUDB"])` |
| `workspace.dev(callback)` | Scaffolding/testing | `workspace.dev((t) => t.scaffold(View, "ROW"))` |

---

## GetDimensionLongKey Pattern

Convert dimension values to long keys using SCOPE:

```typescript
const scope = `
Output =
    SELECT
        Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey(LicenseModel) AS LicenseModelKey,
        Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey(SubcriptionProductCombination) AS ConsumerSubsProductSkuKey
    FROM InputData;
`;
```

### When to Use GetDimensionLongKey

| Use Case | Method |
|----------|--------|
| String → Long key | `GetDimensionLongKey(columnValue)` |
| Standard dimensions | Most dimension columns end with `*Key` |
| AllUp processing | After `DimensionAllUpProcessor` |

---

## DimensionAllUpProcessor Pattern

Enrich data with AllUp dimension values:

```typescript
const scope = `
[PARTITION = (PARTITIONCOUNT = 1250)]
EnrichedData =
    PROCESS InputData
    USING DimensionAllUpProcessor("Dimension1,Dimension2,Dimension3");
`;
```

### Configuration

| Parameter | Type | Description |
|-----------|------|-------------|
| Dimension list | `string` | Comma-separated dimension column names |
| PARTITIONCOUNT | `number` | Parallel partition count (typically 1250) |

---

## Complete Pipeline File Structure

```
src/Metrics/Scenario/CopilotPaidSubscriber/
├── CopilotPaidSubscriber.ts    # All-in-one file with Schema, Dataset, View, Activity, Pipeline
```

### Single-File vs Multi-File Pattern

| Pattern | When to Use |
|---------|-------------|
| **Single-file** | Simple metrics with few components |
| **Multi-file** | Complex pipelines with reusable components |

For complex pipelines, split into:
- `schema.ts` - Schema definitions
- `dataset.ts` - Dataset classes
- `activity.ts` - Activity logic
- `pipeline.ts` - Pipeline orchestration
- `view.ts` - View definitions
- `builder.ts` - Workspace registration

---

## ProductUsage Metrics Pipeline Pattern (Advanced)

Complete pattern for product usage metrics with fast/final mode and dynamic schema.

### TumblingWindowPipeline with Fast/Final Mode

```typescript
import { DynamicSchema, SchemaBuilder, ScopeActivity, ScopeActivityQuery, ScopeView, StructuredStream, TumblingWindowPipeline, schedule } from "@nitro/nitro";
import { ideasPath } from "@labs/ideas";

export class CopilotExtensionProductUsageMetricsPipeline extends TumblingWindowPipeline {
    constructor(
        readonly props: CopilotExtensionProductUsageProps,
        readonly extensibilityTenantWWUsageView: ScopeView<DynamicSchema, any>,
        readonly extensibilityTenantWWActiveExtensionsView: ScopeView<DynamicSchema, any>,
        readonly isFast: boolean = false
    ) {
        super(
            {
                name: `CopilotExtensionProductUsageMetrics_Pipe${isFast ? "_Fast" : ""}`,
                active: isFast ? props.pipelineSetting.fast?.isActive || false : props.pipelineSetting.final.isActive,
                monitoring: {
                    active: isFast ? props.pipelineSetting.fast?.monitorEnabled || false : props.pipelineSetting.final.monitorEnabled,
                    alert: {
                        attempts: 6,
                        icm: { severity: 2 },
                    },
                },
                schedule: isFast
                    ? schedule.daily(props.pipelineSetting.fast?.pipelineStartDate || props.pipelineSetting.final.pipelineStartDate)
                    : schedule.daily(props.pipelineSetting.final.pipelineStartDate),
                concurrency: {
                    maxQueued: isFast ? props.pipelineSetting.fast?.maxConcurrency || 10 : props.pipelineSetting.final.maxConcurrency,
                    maxRuns: isFast ? props.pipelineSetting.fast?.maxConcurrency || 10 : props.pipelineSetting.final.maxConcurrency,
                },
                delay: isFast ? props.pipelineSetting.fast?.delay || props.pipelineSetting.final.delay : props.pipelineSetting.final.delay,
            },
            [new CopilotExtensionProductUsageMetricsActivity(props, extensibilityTenantWWUsageView, extensibilityTenantWWActiveExtensionsView, isFast)]
        );
    }
}
```

### ScopeActivity with Dynamic Views and query.code()

```typescript
class CopilotExtensionProductUsageMetricsActivity extends ScopeActivity {
    readonly outputDataset: CopilotExtensionProductUsageMetricsDataset;

    constructor(
        readonly props: CopilotExtensionProductUsageProps,
        readonly extensibilityTenantWWUsageView: ScopeView<DynamicSchema, any>,
        readonly extensibilityTenantWWActiveExtensionsView: ScopeView<DynamicSchema, any>,
        readonly isFast: boolean = false
    ) {
        super({
            name: `CopilotExtensionProductUsageMetrics_Act${isFast ? "_Fast" : ""}`,
            fileName: `CopilotExtensionProductUsageMetrics_Act${isFast ? "_Fast" : ""}.script`,
            tokens: Math.max(600, isFast ? props.pipelineSetting.fast?.tokenAllocation || 600 : props.pipelineSetting.final.tokenAllocation),
            jobPriority: isFast ? props.pipelineSetting.fast?.jobPriority || 91 : props.pipelineSetting.final.jobPriority,
            references: [{ library: "Internal.IDEAs.DBScorecard.UsageProfile.dll", namespaces: ["Internal.IDEAs.DBScorecard.UsageProfile.Processors"] }],
        });
        this.outputDataset = new CopilotExtensionProductUsageMetricsDataset(props, isFast);
    }

    definition(query: ScopeActivityQuery): void {
        let inputs: { [key: string]: any } = {};

        // Read from views with window time range
        inputs["CopilotExtensionTAU_WW"] = query
            .read(this.extensibilityTenantWWUsageView, {
                timeRange: (t) => t.from(t.windowStartTime).to(t.windowEndTime),
            })
            .withArgs({})
            .where((cols) => cols.string("AgentInvocationSurface").eq("AllUp"));

        // Execute SCOPE business logic
        const result = query
            .code(businessLogic(this.isFast), inputs, {
                output: this.outputDataset.schema,
            })
            .output.toDynamic();

        query.write(result, this.outputDataset);
    }
}
```

### StructuredStream with Dynamic Schema and clusteredBy

```typescript
export class CopilotExtensionProductUsageMetricsDataset extends StructuredStream<DynamicSchema> {
    constructor(readonly props: CopilotExtensionProductUsageProps, readonly isFast: boolean = false) {
        const schemaBuilder = new SchemaBuilder();
        buildSchema(schemaBuilder, props.outputConfig.datasets.copilotExtensionProductUsageMetrics.schema, false);

        super(
            {
                name: `CopilotExtensionProductUsageMetrics_Dtst${isFast ? "_Fast" : ""}`,
                version: props.commonSetting.version,
                path: ideasPath.publish({
                    category: "Usage",
                    entity: "Application",
                    audience: "Neutral",
                    path: "UsageMetrics",
                    assetName: props.commonSetting.productName,
                }),
                gdprTags: (g) => g.asset.nonPersonal,
                expiryTimeInDays: isFast ? props.pipelineSetting.fast?.expiryTimeInDays || 90 : props.pipelineSetting.final?.expiryTimeInDays,
                clusteredBy: [
                    { name: "ExtensionId", direction: "asc" },
                    { name: "Area", direction: "asc" },
                ],
            },
            schemaBuilder.toSchema()
        );
    }
}
```

---

## TrendType Flattening Pattern

Convert TrendType (RL1/RL7/RL28) to Daily/Weekly/Monthly columns in SCOPE:

```scope
// Flatten TrendType to individual columns
CopilotExtension_Transform =
    SELECT
        Date,
        Application,
        ExtensionId,
        ExtensionName,
        (TrendType == "RL1") ? (long) ActiveUserCount : (long) long.Parse("0") AS DAU,
        (TrendType == "RL7") ? (long) ActiveUserCount : (long) long.Parse("0") AS WAU,
        (TrendType == "RL28")? (long) ActiveUserCount : (long) long.Parse("0") AS MAU,
        (TrendType == "RL1") ? (long) ReturningUserCount : (long) long.Parse("0") AS DailyReturningUsers,
        (TrendType == "RL7") ? (long) ReturningUserCount : (long) long.Parse("0") AS WeeklyReturningUsers,
        (TrendType == "RL28") ? (long) ReturningUserCount : (long) long.Parse("0") AS MonthlyReturningUsers,
        (TrendType == "RL1") ? UserActiveNDays : "0" AS DailyUserActiveDays,
        (TrendType == "RL7") ? UserActiveNDays : "0,0,0,0,0,0,0" AS WeeklyUserActiveDays,
        (TrendType == "RL28") ? UserActiveNDays : "0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0" AS MonthlyUserActiveDays
    FROM InputData;

// Re-aggregate after flattening
CopilotExtension_Agg =
    SELECT
        Date, Application, ExtensionId, ExtensionName,
        SUM(DAU) AS DAU,
        SUM(WAU) AS WAU,
        SUM(MAU) AS MAU,
        CsvSumAgg(DailyUserActiveDays) AS DailyUserActiveDays,
        CsvSumAgg(WeeklyUserActiveDays) AS WeeklyUserActiveDays,
        CsvSumAgg(MonthlyUserActiveDays) AS MonthlyUserActiveDays
    FROM CopilotExtension_Transform
    HAVING MAU > 5;  // Filter low-volume rows
```

### TrendType Mapping Table

| TrendType | Period | Column Prefix |
|-----------|--------|---------------|
| `RL1` | Daily | `Daily*`, `DAU` |
| `RL7` | Weekly | `Weekly*`, `WAU` |
| `RL28` | Monthly | `Monthly*`, `MAU` |

---

## CsvSumAgg and CsvMetricsCalculation Patterns

Use custom CSV aggregation for user active days distributions:

```scope
// Aggregate CSV string distributions
Output =
    SELECT
        ExtensionId,
        CsvSumAgg(UserActiveNDays) AS UserActiveNDays,
        CsvMetricsCalculation.CalculateWeightedAvgDays(UserActiveNDays) AS WeightedAvgDaysUsed
    FROM InputData;
```

### CSV Aggregation Functions

| Function | Input | Output | Use Case |
|----------|-------|--------|----------|
| `CsvSumAgg(col)` | CSV string | Summed CSV | Aggregate user active day counts |
| `CsvMetricsCalculation.CalculateWeightedAvgDays(col)` | CSV string | `double` | Calculate weighted average days used |

---

## Multi-Condition LEFT OUTER JOIN Pattern

When joining with many dimension columns:

```scope
CopilotExtension_Agg =
    SELECT
        L.*,
        COALESCE(R.DailyActiveExtensions, 1) AS DailyActiveExtensions,
        COALESCE(R.WeeklyActiveExtensions, 1) AS WeeklyActiveExtensions,
        COALESCE(R.MonthlyActiveExtensions, 1) AS MonthlyActiveExtensions
    FROM CopilotExtension_Agg AS L
    LEFT OUTER JOIN ActiveExtensions AS R
    ON L.ExtensionId == R.ExtensionId
        AND L.ExtensionName == R.ExtensionName
        AND L.Application == R.Application
        AND L.Platform == R.Platform
        AND L.OS == R.OS
        AND L.HostName == R.HostName
        AND L.CustomerSegment == R.CustomerSegment
        AND L.Area == R.Area
        AND L.IsS500 == R.IsS500;
```

### Best Practices for Multi-Condition Joins

| Practice | Description |
|----------|-------------|
| Use `L.*` for all left columns | Avoid listing every column |
| Use `COALESCE()` for defaults | Handle NULL from LEFT JOIN |
| Order conditions logically | Primary keys first, then dimensions |
| Use alias prefixes | `L.` and `R.` for clarity |
