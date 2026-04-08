# Advanced SCOPE Patterns

Additional advanced patterns not covered in the focused reference files.

> **📖 For common patterns covered elsewhere, see:**
> - [Dynamic SCOPE Patterns](dynamic-scope-patterns.md) - Template literals, custom C#, `query.code()`
> - [Profile Patterns](profile-patterns.md) - `readProfile()`, extensions, timeRange
> - [Dimension Processor Patterns](dimension-processor-patterns.md) - DimensionAllUpV2, AppHierarchy
> - [Metrics Calculation Patterns](metrics-calculation-patterns.md) - Percentiles, WoW/Wo4W, Scorecard
> - [SCD Patterns](scd-patterns.md) - Slowly Changing Dimension Type 2

This file contains edge-case patterns and complex business logic examples.

---

## Dynamic Activity Constructor Pattern

Use environment callback for dynamic activity configuration:

```typescript
export class MyTenantUsageActivity extends ScopeActivity {
    constructor(readonly props: MyProperties, readonly isFast: boolean) {
        const activityName = `${props.productName}_TenantUsage_Act${isFast ? "_Fast" : ""}`;
        
        // Dynamic constructor with (env, partition) callback
        super((env, p) => ({
            name: activityName,
            fileName: `../../pipelines/${props.productName}/${p}/${activityName}.script`,
            tokens: Math.floor(props.pipelineSettings.tokenAllocation / 2),
            jobPriority: isFast ? props.pipelineSettings.fastJobPriority ?? 91 : props.pipelineSettings.jobPriority,
            references: [
                { library: "Internal.IDEAs.DBScorecard.UsageProfile.dll", namespaces: ["Internal.IDEAs.DBScorecard.UsageProfile.Processors"] },
            ],
        }));
    }
}
```

### Key Features

| Feature | Description | Example |
|---------|-------------|---------|
| `(env, p) =>` | Environment and partition callback | Dynamic file paths per partition |
| `fileName` with `p` | Partition-specific script output | `../../pipelines/${p}/${name}.script` |
| Conditional priority | Different priority for fast/final | `isFast ? 91 : props.jobPriority` |

---

## OutcomeId-Based TrendType Separation Pattern

Separate data by OutcomeId to create TrendType columns (RL1/RL7/RL28):

```scope
// Read with OutcomeSelection filter
UserActive = query
    .read(outcomeExtension, { timeRange: ... })
    .withArgs({
        OutcomeSelection: lang.literal([4636, 4637, 4638]),  // RL1, RL7, RL28
    });

// In SCOPE: Separate by OutcomeId
CopilotUserActive_RL1 =
    SELECT
        "RL1" AS TrendType,
        OMSTenantId,
        Application,
        COUNT(DISTINCT UserId) AS ActiveUserCount,
        SUM(ActionCount) AS ActionCount
    FROM CopilotUserActive
    WHERE OutcomeId == 4636;  // Daily

CopilotUserActive_RL7 =
    SELECT
        "RL7" AS TrendType,
        OMSTenantId,
        Application,
        COUNT(DISTINCT UserId) AS ActiveUserCount,
        SUM(ActionCount) AS ActionCount
    FROM CopilotUserActive
    WHERE OutcomeId == 4637;  // Weekly

CopilotUserActive_RL28 =
    SELECT
        "RL28" AS TrendType,
        OMSTenantId,
        Application,
        COUNT(DISTINCT UserId) AS ActiveUserCount,
        SUM(ActionCount) AS ActionCount
    FROM CopilotUserActive
    WHERE OutcomeId == 4638;  // Monthly

// Union back together
CopilotUserActive =
    SELECT * FROM CopilotUserActive_RL1
    UNION ALL BY NAME
    SELECT * FROM CopilotUserActive_RL7
    UNION ALL BY NAME
    SELECT * FROM CopilotUserActive_RL28;
```

### OutcomeId to TrendType Mapping

| OutcomeId | TrendType | Period |
|-----------|-----------|--------|
| 4636 | RL1 | Daily |
| 4637 | RL7 | Weekly (7 days) |
| 4638 | RL28 | Monthly (28 days) |

---

## LicenseModel Derivation with CASE WHEN Pattern

Derive LicenseModel from multiple boolean columns:

```scope
CopilotUserActive =
    SELECT
        *.Except(M365CopilotEnabled, M365Enabled),
        CASE
            WHEN M365CopilotEnabled == "AllUp" AND M365Enabled == "AllUp" THEN "AllUp"
            WHEN M365CopilotEnabled == "True" THEN "M365 Copilot License"
            WHEN M365Enabled == "True" THEN "M365 License (no Copilot)"
            ELSE "Entra ID Non-M365 License"
        END AS LicenseModel
    FROM CopilotUserActive
    WHERE
        (M365Enabled == "AllUp" AND M365CopilotEnabled == "AllUp") OR
        (M365Enabled IN ("True", "False") AND M365CopilotEnabled IN ("True", "False"));
```

### LicenseModel Hierarchy

| Priority | Condition | LicenseModel Value |
|----------|-----------|-------------------|
| 1 | Both AllUp | "AllUp" |
| 2 | Copilot enabled | "M365 Copilot License" |
| 3 | M365 only | "M365 License (no Copilot)" |
| 4 | Neither | "Entra ID Non-M365 License" |

---

## Application Filtering and Renaming Pattern

Filter and rename application values in SCOPE:

```scope
// Filter and rename Copilot Chat
CopilotChatCopilotUserActive =
    SELECT
        OutcomeId,
        OMSTenantId,
        UserId,
        "Copilot Chat" AS Application,  // Rename from source applications
        App_Platform,
        OS_Name,
        M365CopilotEnabled,
        M365Enabled,
        ActionCount
    FROM ComCopilotChatUserActive
    WHERE !string.IsNullOrEmpty(OMSTenantId)
        AND !string.IsNullOrEmpty(UserId)
        AND Application IN ("Bing Chat Enterprise", "M365 Chat");  // Source filter

// Filter for CompliantWebChat
WebCopilotUserActive =
    SELECT
        OutcomeId,
        OMSTenantId,
        UserId,
        "CompliantWebChat" AS Application,
        App_Platform,
        OS_Name,
        M365CopilotEnabled,
        M365Enabled,
        ActionCount
    FROM ComCopilotChatUserActive
    WHERE !string.IsNullOrEmpty(OMSTenantId)
        AND !string.IsNullOrEmpty(UserId)
        AND Application == "Bing Chat Enterprise";

// Combine all filtered sets
CopilotUserActive =
    SELECT * FROM CopilotChatCopilotUserActive
    UNION ALL BY NAME
    SELECT * FROM WebCopilotUserActive
    UNION ALL BY NAME
    SELECT * FROM WorkCopilotUserActive;
```

### Pattern Use Cases

| Pattern | Use Case |
|---------|----------|
| Literal AS | Standardize application names across sources |
| WHERE IN | Filter to specific source applications |
| UNION ALL BY NAME | Combine filtered subsets by column name matching |

---

## Record<string, Transform<any>> Input Pattern

Use typed Record for building dynamic inputs in ScopeActivity:

```typescript
definition(query: ScopeActivityQuery): void {
    // Initialize typed input record
    let inputs: Record<string, Transform<any>> = {};
    
    // Add profile extension attributes
    inputs = getRequiredAttributesFromExtensions(query, this.outputDataset.schema, this.isFast);

    // Add outcome extension data with named variable
    let variableName = "ComCopilotChatUserActive";
    const userActive = query
        .read(this.props.inputHostOutcomeExtensionsBranch2.get(OutcomeExtensionType.UserActive)!, {
            timeRange: (t) => t.from(t.windowStartTime).to(t.windowEndTime),
            variableName: variableName,
        })
        .withArgs({
            OutcomeSelection: lang.literal([4636, 4637, 4638]),  // RL1, RL7, RL28
            Attributes: " Application, App_Platform, OS_Name, FeatureEntryPoint, M365CopilotEnabled ",
        })
        .select(...getDefaultInputColumns(this.props, true));
    inputs[variableName] = userActive;

    // Execute with typed inputs
    const result = query.code(getBusinessLogicScript(this.props), inputs, {
        Output: this.outputDataset.schema,
    });

    query.write(result.Output.toDynamic(), this.outputDataset);
}
```

### Key Techniques

| Technique | Description |
|-----------|-------------|
| `Record<string, Transform<any>>` | Type-safe input dictionary |
| `variableName` option | Match SCOPE variable name to input key |
| `.withArgs()` | Pass parameters to view/extension |
| Spread in `.select()` | `...getDefaultInputColumns()` for dynamic column selection |

---

## TrendType Row-to-Column Flattening Pattern

Flatten TrendType rows (RL1/RL7/RL28) into separate columns (Daily/Weekly/Monthly) using conditional SUM:

```scope
// Input: Rows with TrendType column containing "RL1", "RL7", "RL28"
// Output: Single row with DailyX, WeeklyX, MonthlyX columns

CopilotUsage_Agg =
    SELECT
        OMSTenantId,
        Application,
        Platform,
        OS,
        LicenseModel,
        // Conditional SUM for each TrendType
        SUM((TrendType == "RL1") ? (long) ActionCount : (long) long.Parse("0")) AS DailyM365CopilotTries,
        SUM((TrendType == "RL7") ? (long) ActionCount : (long) long.Parse("0")) AS WeeklyM365CopilotTries,
        SUM((TrendType == "RL28") ? (long) ActionCount : (long) long.Parse("0")) AS MonthlyM365CopilotTries,
        SUM((TrendType == "RL1") ? (long) ActiveUserCount : (long) long.Parse("0")) AS DailyM365CopilotAU,
        SUM((TrendType == "RL7") ? (long) ActiveUserCount : (long) long.Parse("0")) AS WeeklyM365CopilotAU,
        SUM((TrendType == "RL28") ? (long) ActiveUserCount : (long) long.Parse("0")) AS MonthlyM365CopilotAU,
        // Conditional MAX for tenant existence, then COUNT DISTINCT
        MAX(IF(TrendType == "RL1" && ActiveUserCount > 0, OMSTenantId, null)) AS DailyM365CopilotTenant,
        MAX(IF(TrendType == "RL7" && ActiveUserCount > 0, OMSTenantId, null)) AS WeeklyM365CopilotTenant,
        MAX(IF(TrendType == "RL28" && ActiveUserCount > 0, OMSTenantId, null)) AS MonthlyM365CopilotTenant
    FROM CopilotUsage
    LEFT OUTER JOIN TenantAttributes ON CopilotUsage.OMSTenantId == TenantAttributes.OMSTenantId;

// Then COUNT DISTINCT the nullable tenant IDs
FinalAgg =
    SELECT
        Application,
        Platform,
        OS,
        LicenseModel,
        SUM(DailyM365CopilotTries) AS DailyM365CopilotTries,
        COUNT(DISTINCT DailyM365CopilotTenant) AS DailyM365CopilotTenants,
        COUNT(DISTINCT WeeklyM365CopilotTenant) AS WeeklyM365CopilotTenants,
        COUNT(DISTINCT MonthlyM365CopilotTenant) AS MonthlyM365CopilotTenants
    FROM CopilotUsage_Agg;
```

### TrendType Flattening Techniques

| Pattern | Description | Example |
|---------|-------------|---------|
| Conditional SUM | Sum only when TrendType matches | `SUM((TrendType == "RL1") ? val : 0)` |
| Ternary with cast | Ensure type consistency | `(long) ActionCount : (long) long.Parse("0")` |
| MAX with IF | Get value only when condition met | `MAX(IF(TrendType == "RL1" && Count > 0, Id, null))` |
| COUNT DISTINCT nullable | Count non-null distinct values | `COUNT(DISTINCT DailyTenant)` |

---

## Array Element-wise MAX Aggregation Pattern

Aggregate comma-separated string arrays element-by-element using ARRAY_AGG with C# LINQ:

```scope
// When UserActiveNDays/DailyUserCountByDate are CSV strings like "10,20,30"
// Take element-wise MAX across all rows when grouping

OutputData =
    SELECT
        Date,
        OMSTenantId,
        Application,
        // Other dimensions...
        MAX(ActiveUserCount) AS ActiveUserCount,
        // Element-wise MAX for CSV arrays
        string.Join(",",
            ARRAY_AGG(
                ScopeArray.Create<long>(
                    UserActiveNDays
                    .Split(',')
                    .Select(part => long.Parse(part.Trim()))
                    .ToArray()
                )
            )
            .SelectMany(inner => inner.Select((item, index) => new { item, index }))
            .GroupBy(i => i.index, i => i.item)
            .Select(g => g.AsEnumerable())
            .Select(ele => (long) ele.Max())
            .ToArray()
        ) AS UserActiveNDays,
        string.Join(",",
            ARRAY_AGG(
                ScopeArray.Create<long>(
                    DailyUserCountByDate
                    .Split(',')
                    .Select(part => long.Parse(part.Trim()))
                    .ToArray()
                )
            )
            .SelectMany(inner => inner.Select((item, index) => new { item, index }))
            .GroupBy(i => i.index, i => i.item)
            .Select(g => g.AsEnumerable())
            .Select(ele => (long) ele.Max())
            .ToArray()
        ) AS DailyUserCountByDate
    FROM InputData
    GROUP BY Date, OMSTenantId, Application;
```

### LINQ Chain Breakdown

| Step | LINQ Method | Purpose |
|------|-------------|---------|
| 1 | `Split(',')` | Convert CSV string to array |
| 2 | `Select(part => long.Parse())` | Parse each element to long |
| 3 | `ScopeArray.Create<long>()` | Create SCOPE-compatible array |
| 4 | `ARRAY_AGG()` | Aggregate arrays from all rows |
| 5 | `.SelectMany(inner => inner.Select((item, index) => new { item, index }))` | Flatten with index tracking |
| 6 | `.GroupBy(i => i.index, i => i.item)` | Group by position (index) |
| 7 | `.Select(g => g.AsEnumerable()).Select(ele => (long) ele.Max())` | Take MAX per position |
| 8 | `string.Join(",", ...)` | Convert back to CSV string |

---

## StructuredStream with clusteredBy Configuration

Configure output datasets with clustering for optimized queries:

```typescript
export class MyProductUsageDataset extends StructuredStream<DynamicSchema> {
    constructor(readonly props: MyProps, readonly isFast: boolean = false) {
        const schemaBuilder = new SchemaBuilder();
        buildSchema(schemaBuilder, props.outputConfig.datasets.productUsage.schema, false);

        super(
            {
                name: `MyProductUsageMetrics_Dtst${isFast ? "_Fast" : ""}`,
                version: props.commonSetting.version,
                path: ideasPath.publish({
                    category: "Usage",
                    entity: "Application",
                    audience: "Neutral",
                    path: "UsageMetrics",
                    assetName: props.commonSetting.productName,
                }),
                gdprTags: (g) => g.asset.nonPersonal,
                expiryTimeInDays: isFast 
                    ? props.pipelineSetting.fast?.expiryTimeInDays || 90 
                    : props.pipelineSetting.final?.expiryTimeInDays,
                // clusteredBy for query optimization
                clusteredBy: [
                    {
                        name: "Application",
                        direction: "asc",
                    },
                ],
            },
            schemaBuilder.toSchema()
        );
    }
}
```

### clusteredBy Options

| Option | Type | Description |
|--------|------|-------------|
| `name` | string | Column name to cluster by |
| `direction` | "asc" \| "desc" | Sort direction for the cluster |

### When to Use clusteredBy

| Use Case | Recommended Cluster Column |
|----------|---------------------------|
| Queries filter by Application | `Application` |
| Queries filter by Date | `Date` |
| Queries filter by Tenant | `OMSTenantId` |
| Multi-column filters | Multiple clusteredBy entries |

---

## SchemaBuilder with Helper Function Pattern

Use helper functions for dynamic schema construction:

```typescript
import { SchemaBuilder, column } from "@nitro/nitro";

// Schema configuration from props
interface SchemaConfig {
    columns: {
        name: string;
        type: "string" | "long" | "double" | "dateTime" | "int";
        nullable?: boolean;
        description?: string;
    }[];
}

// Helper function to build schema dynamically
export function buildSchema(
    schemaBuilder: SchemaBuilder, 
    config: SchemaConfig, 
    includeOptionalColumns: boolean = true
): void {
    for (const col of config.columns) {
        switch (col.type) {
            case "string":
                schemaBuilder.add(col.name, column.string("None", { 
                    description: col.description,
                    nullable: col.nullable 
                }));
                break;
            case "long":
                schemaBuilder.add(col.name, column.long("None", { 
                    description: col.description,
                    nullable: col.nullable 
                }));
                break;
            case "double":
                schemaBuilder.add(col.name, column.double("None", { 
                    description: col.description,
                    nullable: col.nullable 
                }));
                break;
            case "dateTime":
                schemaBuilder.add(col.name, column.dateTime("None", { 
                    description: col.description,
                    nullable: col.nullable 
                }));
                break;
            case "int":
                schemaBuilder.add(col.name, column.int("None", { 
                    description: col.description,
                    nullable: col.nullable 
                }));
                break;
        }
    }
}

// Usage
const schemaBuilder = new SchemaBuilder();
buildSchema(schemaBuilder, props.outputConfig.datasets.myDataset.schema, false);
const schema = schemaBuilder.toSchema();
```

### Benefits

| Benefit | Description |
|---------|-------------|
| Centralized config | Schema defined in configuration, not hardcoded |
| Reusability | Same builder function across multiple datasets |
| Flexibility | Easy to add/remove columns via config |
| Type safety | TypeScript ensures valid column types |

---

## Multi-Outcome Processing Pattern

Combine multiple outcome types (UserActive + FeatureAction) in a single activity:

```typescript
class MyMetricsActivity extends ScopeActivity {
    definition(query: ScopeActivityQuery): void {
        // Read UserActive outcome with specific OutcomeSelection
        var userActive = query
            .read(PLSUsageFull1Contracts.M365CopilotCommercialUserActive_Fast_v1)
            .withArgs({
                OutcomeSelection: [24],  // ActiveInLast7Days
                Attributes: "Application,OS_Name,App_Platform,FeatureName",
            })
            .select("OutcomeId", "UserId", "OMSTenantId", "FeatureName", "ActionCount")
            .rename({ App_Platform: "Platform", OS_Name: "OS" });

        // Read FeatureAction outcome with different OutcomeSelection
        var featureAction = query
            .read(PLSUsageFull1Contracts.M365CopilotCommercialFeatureActions_Fast_v1)
            .withArgs({
                OutcomeSelection: [38, 6259],  // IsSeen, IsTriedInitiate
                Attributes: "Application,OS_Name,App_Platform",
            })
            .select("OutcomeId", "UserId", "OMSTenantId", "ActionCount")
            .rename({ App_Platform: "Platform", OS_Name: "OS" });

        // Process and combine in SCOPE
        var result = query.code(businessLogicScript, {
            UserActiveData: userActive,
            FeatureActionData: featureAction,
        }, { Output: outputDataset.schema });

        query.write(result.Output, outputDataset);
    }
}
```

### Outcome Processing SCOPE Pattern

```scope
// Step 1: Apply DimensionAllUpProcessor to each outcome type
[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=1000, REQUIRED=true)]
UserActiveProcessed =
    PROCESS UserActiveData
    USING DimensionAllUpProcessor("Platform,OS,M365CopilotEnabled,ApplicationSurface");

[PARTITION=(PARTITIONCOUNT=1000, REQUIRED=true)]
FeatureActionProcessed =
    PROCESS FeatureActionData
    USING DimensionAllUpProcessor("Platform,OS,M365CopilotEnabled,ApplicationSurface");

// Step 2: Aggregate with boolean flags per OutcomeId
UserActiveAgg = 
    SELECT
        "RL7" AS TrendType,
        Application,
        OMSTenantId,
        Platform,
        IF(OutcomeId IN (24), true, false) AS IsActive,
        COUNT(DISTINCT UserId) AS UserCount,
        SUM(ActionCount) AS ActionCount
    FROM UserActiveProcessed;

FeatureActionAgg =
    SELECT
        "RL7" AS TrendType,
        Application,
        OMSTenantId,
        Platform,
        IF(OutcomeId IN (38), true, false) AS IsSeen,
        IF(OutcomeId IN (6259), true, false) AS IsClicked,
        COUNT(DISTINCT UserId) AS UserCount,
        SUM(ActionCount) AS ActionCount
    FROM FeatureActionProcessed;

// Step 3: Aggregate boolean flags to measures
UserActiveFinal = 
    SELECT
        TrendType, Application, OMSTenantId, Platform,
        SUM(IF(IsActive, UserCount, 0)) AS ActiveUserCount,
        SUM(IF(IsActive, ActionCount, 0)) AS ActiveActionCount
    FROM UserActiveAgg;

FeatureActionFinal =
    SELECT
        TrendType, Application, OMSTenantId, Platform,
        SUM(IF(IsSeen, UserCount, 0)) AS SeenUserCount,
        SUM(IF(IsSeen, ActionCount, 0)) AS SeenActionCount,
        SUM(IF(IsClicked, UserCount, 0)) AS ClickedUserCount,
        SUM(IF(IsClicked, ActionCount, 0)) AS ClickedActionCount
    FROM FeatureActionAgg;

// Step 4: Combine with UNION ALL BY NAME (padding missing columns)
Output =
    SELECT
        TrendType, Application, OMSTenantId, Platform,
        ActiveUserCount, ActiveActionCount,
        (long) 0 AS SeenUserCount,
        (long) 0 AS SeenActionCount,
        (long) 0 AS ClickedUserCount,
        (long) 0 AS ClickedActionCount
    FROM UserActiveFinal
    UNION ALL BY NAME
    SELECT
        TrendType, Application, OMSTenantId, Platform,
        (long) 0 AS ActiveUserCount,
        (long) 0 AS ActiveActionCount,
        SeenUserCount, SeenActionCount,
        ClickedUserCount, ClickedActionCount
    FROM FeatureActionFinal;
```

### Key Patterns

| Pattern | Description |
|---------|-------------|
| Separate OutcomeSelection | Different outcome IDs for different metric types |
| DimensionAllUpProcessor | Expands dimensions with "AllUp" values |
| Boolean flags per OutcomeId | `IF(OutcomeId IN (...), true, false)` |
| Conditional SUM | `SUM(IF(IsActive, UserCount, 0))` |
| UNION ALL BY NAME with padding | Combine different schemas with literal zeros |

---

## getContractOrView() Dynamic View Selection Pattern

Select between Nitro contracts or views dynamically:

```typescript
import { getContractOrView } from "@alwaysOn/index";

// Read using dynamic view selection
let hourlyData = query
    .read(getContractOrView("Usr_Con_AU_BizChatCopilotHourly_Int", 1), {
        timeRange: (r) => r.from(r.windowStartTime.addDays(-27)).to(r.windowEndTime.addMinutes(-1)),
        condition: query.variables.windowStartTime.ge(dateTime.utc(2025, 7, 15)),
    })
    .named("HourlyData")
    .toDynamic();
```

### Key Techniques

| Technique | Description | Example |
|-----------|-------------|---------|
| `getContractOrView(name, version)` | Dynamically get contract or view | `getContractOrView("ViewName", 1)` |
| `condition` in read options | Skip read if condition not met | `condition: windowStart.ge(dateTime.utc(...))` |
| `.named()` | Name the variable for SCOPE | `.named("HourlyData")` |
| `.toDynamic()` | Convert to dynamic for SCOPE | Allows SCOPE to reference |

---

## LEFT OUTER HASH JOIN Pattern

Efficient hash join for user dimension enrichment:

```scope
[PARTITION(UserId) = (PARTITIONCOUNT = 1250)]
EnrichedData =
    SELECT
        C.*,
        U.CountryCode,
        U.Area
    FROM HourlyData AS C
    LEFT OUTER HASH JOIN UserSummary AS U
    ON C.UserId == U.UserId;
```

### JOIN Type Comparison

| JOIN Type | Use Case | Syntax |
|-----------|----------|--------|
| `LEFT OUTER HASH JOIN` | Large left table, smaller right table | Optimized for dimension lookups |
| `LEFT OUTER JOIN` | Standard left join | General purpose |
| `INNER JOIN` | Only matching rows | When non-match should be filtered |
| `LEFT SEMIJOIN` | Filter based on existence | `LEFT SEMIJOIN ON condition` |

---

## Rolling Window Time Range Pattern

Calculate multiple rolling windows (RL1/RL7/RL28) from hourly data:

```scope
// Read data with 28-day lookback
query.read(hourlyView, {
    timeRange: (r) => r.from(r.windowStartTime.addDays(-27)).to(r.windowEndTime),
});

// Calculate each rolling window
Output =
    SELECT
        "RL1" AS TrendType,
        Application,
        COUNT(DISTINCT UserId) AS UserCount
    FROM Data WHERE Date == @windowStart
    UNION ALL BY NAME
    SELECT
        "RL7" AS TrendType,
        Application,
        COUNT(DISTINCT UserId) AS UserCount
    FROM Data WHERE Date >= @windowStart.AddDays(-6) AND Date <= @windowStart
    UNION ALL BY NAME
    SELECT
        "RL28" AS TrendType,
        Application,
        COUNT(DISTINCT UserId) AS UserCount
    FROM Data WHERE Date >= @windowStart.AddDays(-27) AND Date <= @windowStart;
```

### Rolling Window Calculations

| TrendType | Date Range | Description |
|-----------|------------|-------------|
| `RL1` | `Date == @windowStart` | Single day (daily) |
| `RL7` | `Date >= @windowStart.AddDays(-6)` | 7-day rolling |
| `RL28` | `Date >= @windowStart.AddDays(-27)` | 28-day rolling |

---

## ScopeView with Parameter Substitution Pattern

Pass parameters to views using `query.variables`:

```typescript
class MyStorageView extends ScopeView<StorageSchema, StorageParams> {
    definition(query: ScopeViewQuery<StorageParams>): TransformReturnType<StorageSchema> {
        // Read input view with parameter substitution
        var inputData = query.read(ExtensionView).withArgs({
            HistoryDate: query.variables.HistoryDate,  // Pass parameter to upstream view
        });

        return query.code(`
            result = SELECT * FROM inputData;
        `, { inputData }, { result: new StorageSchema() }).result;
    }
}
```

### View Parameter Pattern

| Component | Description |
|-----------|-------------|
| `ScopeViewQuery<Params>` | Query with typed parameters |
| `query.variables.ParamName` | Access parameter values |
| `.withArgs({...})` | Pass parameters to upstream views |

---

## ReplaceOrAdd Pattern

Dynamically replace or add columns in SCOPE using `*.ReplaceOrAdd()`:

```scope
// Replace ExtensionType based on complex condition
OutputData =
    SELECT 
        *.ReplaceOrAdd(
            CASE
                WHEN ExtensionId == "P_552e6eda-fc18-7fb9-0ef6-1bf2de3393e4" AND ExtensionName == "Researcher" 
                    THEN "Declarative Copilot"
                WHEN ExtensionId == "BuiltIn_WordDraftingAgent" THEN "Word Agent"
                WHEN ExtensionId == "BuiltIn_ExcelAgent" THEN "Excel Agent"
                WHEN ExtensionId == "BuiltIn_PowerPointAgent" THEN "PowerPoint Agent"
                ELSE ExtensionType
            END AS ExtensionType
        ) 
    FROM InputData;

// Add AllUp value for a dimension
ProcessedData = 
    SELECT *.ReplaceOrAdd("AllUp" AS MetaOSAppType) 
    FROM InputData
    WHERE MetaOSAppType == "1P";
```

### ReplaceOrAdd Use Cases

| Pattern | Description | Example |
|---------|-------------|---------|
| Rename based on condition | Map IDs to friendly names | `CASE WHEN Id == "xyz" THEN "Name"` |
| Add AllUp dimension | Create dimension aggregates | `*.ReplaceOrAdd("AllUp" AS Dimension)` |
| Normalize values | Standardize dimension values | Map multiple types to single category |

---

## executionCondition Pattern

Conditionally execute activities based on window time:

```typescript
class MyActivity extends ScopeActivity {
    constructor(props: MyProps) {
        super({
            name: "MyActivity",
            tokens: 100,
            // Only execute after a specific date
            executionCondition: (context) => context.windowStartTime.ge(dateTime.utc(2025, 9, 1)),
        });
    }
}
```

### executionCondition Use Cases

| Condition | Use Case | Example |
|-----------|----------|---------|
| Date threshold | New activity rollout | `windowStartTime.ge(dateTime.utc(2025, 9, 1))` |
| Day of week | Weekly activities | `windowStartTime.dayOfWeek.eq(1)` |
| Combined | Start date + frequency | `windowStartTime.ge(...).and(...)` |

---

## withColumns with lang.string.literal Pattern

Add literal columns when reading data:

```typescript
const previousWeekData = query
    .read(this.inputView, {
        timeRange: (t) => t.from(t.windowStartTime.addDays(-7)).to(t.windowEndTime.addDays(-7)),
    })
    .withColumns((row, lang) => ({
        // Add literal string columns
        AgentBuilder: lang.string.literal("AllUp"),
        AgentInvocationSurface: lang.string.literal("AllUp"),
    }));
```

### lang.* Literal Methods

| Method | Type | Example |
|--------|------|---------|
| `lang.string.literal(value)` | String | `lang.string.literal("AllUp")` |
| `lang.long.literal(value)` | Long | `lang.long.literal(0)` |
| `lang.int.literal(value)` | Int | `lang.int.literal(100)` |
| `lang.double.literal(value)` | Double | `lang.double.literal(0.5)` |
| `lang.bool.literal(value)` | Boolean | `lang.bool.literal(true)` |

### Use Cases

| Use Case | Description |
|----------|-------------|
| Schema alignment | Add missing columns for UNION operations |
| Default values | Add "AllUp" dimensions for aggregation |
| Flag columns | Add boolean flags to data from specific sources |

---

## Multi-clusteredBy Configuration Pattern

Configure multiple clustering columns for optimized queries:

```typescript
export class MyDataset extends StructuredStream<DynamicSchema> {
    constructor(props: MyProps, isFast: boolean = false) {
        super(
            {
                name: `MyDataset${isFast ? "_Fast" : ""}`,
                version: props.commonSetting.version,
                clusteredBy: [
                    {
                        name: "ExtensionType",
                        direction: "asc",
                    },
                    {
                        name: "ExtensionId",
                        direction: "asc",
                    },
                    {
                        name: "Application",
                        direction: "asc",
                    },
                    {
                        name: "Area",
                        direction: "asc",
                    },
                ],
                monitoring: {
                    sla: duration.fromHours(isFast ? 16 : 36),
                    startTime: dateTime.utc(2025, 11, 24),
                    startSlice: dateTime.utc(2026, 1, 20),  // When monitoring starts
                    alert: {
                        icm: {
                            severity: 2,
                        },
                    },
                },
            },
            schemaBuilder.toSchema()
        );
    }
}
```

### Clustering Best Practices

| Guideline | Description |
|-----------|-------------|
| Order by selectivity | Put most selective columns first |
| Match query patterns | Cluster by columns commonly filtered |
| Limit to 4-5 columns | Too many columns reduces effectiveness |
| Use "asc" for most cases | Ascending order is typically most useful |

### Monitoring Configuration

| Option | Description | Example |
|--------|-------------|---------|
| `sla` | SLA duration | `duration.fromHours(36)` |
| `startTime` | When to start monitoring | `dateTime.utc(2025, 11, 24)` |
| `startSlice` | First slice to monitor | `dateTime.utc(2026, 1, 20)` |
| `alert.icm.severity` | ICM alert severity | `2` (high priority) |

---

## CROSS APPLY for Array-to-Row Flattening Pattern

Flatten array columns into multiple rows using CROSS APPLY:

```scope
// Generate array from custom resolver
result =
    SELECT *,
        FeatureActionTypeResolver.GetFeatureActionType(
            IsPureClientEvent, MessageAuthor, MessageType, IsEchoTraffic, 
            AvailabilityState, SystemActionList, ClientPlatform, Scenario
        ) AS FeatureActionTypes
    FROM InputData;

// Flatten array to rows - one row per array element
result =
    SELECT *
    FROM result
    CROSS APPLY FeatureActionTypes AS FeatureActionType;
```

### CROSS APPLY Use Cases

| Use Case | Description | Example |
|----------|-------------|---------|
| **Array flattening** | One array element per row | `CROSS APPLY Tags AS Tag` |
| **Custom resolver** | DLL method returns array | `GetFeatureActionType(...) AS ActionTypes` |
| **Multiple applications** | One row per application name | `CROSS APPLY ApplicationNames AS Application` |

---

## LEFT ANTISEMIJOIN for Replenishment Pattern

Add missing events (e.g., IsSeen for users who have IsTried but no IsSeen):

```scope
// Step 1: Deduplicate "IsTried" to one action per user + dimensions
TriedDedupped =
    SELECT *,
        ROW_NUMBER() OVER(
            PARTITION BY
                ObjectId,
                BaseApplication,
                HostApplication_Name,
                App_Platform,
                BusinessSource
            ORDER BY
                Time ASC,
                TurnLevelCorrelationId ASC,
                CorrelationId ASC
        ) AS Rank
    FROM InputData
    WHERE FeatureActionType == "IsTried"
    HAVING Rank == 1;

// Step 2: Get all IsSeen events
Seen = SELECT * FROM InputData WHERE FeatureActionType == "IsSeen";

// Step 3: Find users who tried but didn't have seen (LEFT ANTISEMIJOIN)
ReplenishSeen =
    SELECT 
        TriedDedupped.*.Except(Rank, FeatureActionType), 
        "IsSeen" AS FeatureActionType 
    FROM TriedDedupped
    LEFT ANTISEMIJOIN Seen
    ON TriedDedupped.ObjectId == Seen.ObjectId
        AND TriedDedupped.BaseApplication == Seen.BaseApplication
        AND TriedDedupped.HostApplication_Name == Seen.HostApplication_Name
        AND TriedDedupped.App_Platform == Seen.App_Platform
        AND TriedDedupped.BusinessSource == Seen.BusinessSource;

// Step 4: Union original with replenished
result =
    SELECT * FROM InputData
    UNION ALL BY NAME
    SELECT * FROM ReplenishSeen;
```

### ANTISEMIJOIN vs SEMIJOIN

| Join Type | Description | Use Case |
|-----------|-------------|----------|
| `LEFT ANTISEMIJOIN` | Keep rows NOT in right table | Find missing events |
| `LEFT SEMIJOIN` | Keep rows IN right table | Filter existing events |
| `LEFT OUTER JOIN` | Keep all left, nulls for missing | Dimension enrichment |

---

## Custom DLL with C# Filter Methods Pattern

Use custom DLL methods for reusable filtering logic:

```scope
// Reference the custom DLL
USING Internal.IDEAs.BizChat;

// Use C# filter methods from DLL
input_filter =
    SELECT *,
        // Use custom filter method to check if value is in list
        FilterScenario.IsInList(Scenario) 
            ? "BizChat-Web" 
            : (FilterProduct.IsInList(Product) ? "BizChat-Work" : "Unknown") AS CopilotProduct,
        FilterScenario.IsInList(Scenario) 
            ? "Bing Chat Enterprise" 
            : (FilterProduct.IsInList(Product) ? "M365 Chat" : "Other") AS BaseApplication
    FROM InputData
    WHERE
        FilterAppName.IsInList(AppName)
        AND !FilterMSATenant.IsInList(TenantId);

// Use helper methods for derived columns
result =
    SELECT
        *,
        BizChatNRTHelper.GetHostApplication(BaseApplication, ScenarioLower, ClientPlatformLower, ProductLower, AppName) AS HostApplication,
        BizChatNRTHelper.GetAppPlatform(BaseApplication, ScenarioLower, ClientPlatform, ClientPlatformLower, ProductLower) AS AppPlatform,
        BizChatNRTHelper.GetOS(BaseApplication, ProductLower, ClientPlatform) AS OS
    FROM result;

// Use mapping methods for feature lookup
result = 
    SELECT
        *,
        FeatureEntrypointMapping.GetFeatureEntrypoint(HostApplication, Scenario) AS FeatureEntryPoint
    FROM result;
```

### Custom DLL Method Patterns

| Pattern | Method | Purpose |
|---------|--------|---------|
| **Filter list** | `FilterScenario.IsInList(value)` | Check if value in predefined list |
| **Derivation** | `GetHostApplication(...)` | Derive dimension from multiple inputs |
| **Mapping** | `GetFeatureEntrypoint(...)` | Lookup feature from known mappings |
| **Resolver** | `GetFeatureActionType(...)` | Return array of action types |

### ScopeActivity Reference Configuration

```typescript
super({
    name: "MyActivity",
    references: [
        { library: "Internal.IDEAs.BizChat.dll" },
    ],
});
```

---

## Complex Multi-Field CASE WHEN Mapping Pattern

Derive columns from multiple source fields with nested CASE WHEN:

```scope
result =
    SELECT 
        *,
        // Derive HostApplication from BaseApplication + ScenarioLower + ClientPlatformLower
        IF(BaseApplication == "M365 Chat",
            CASE
                WHEN ScenarioLower.StartsWith("ccm", StringComparison.OrdinalIgnoreCase) THEN "CopilotCloudMicrosoft"
                WHEN ScenarioLower.StartsWith("teams", StringComparison.OrdinalIgnoreCase) THEN "Teams"
                WHEN ScenarioLower.StartsWith("outlook", StringComparison.OrdinalIgnoreCase) THEN "Outlook"
                WHEN ScenarioLower.StartsWith("office", StringComparison.OrdinalIgnoreCase) THEN "Microsoft 365"
                WHEN ScenarioLower IN ("compliantwebchat", "standalonebasic", "standaloneedp") 
                     AND ClientPlatformLower IN ("android", "ios") THEN "Microsoft 365"
                WHEN ScenarioLower IN ("compliantwebchat", "standalonebasic", "standaloneedp") 
                     AND ClientPlatformLower IN ("web", string.Empty, "unk_fv") THEN "Edge"
                WHEN ScenarioLower.Contains("edge") THEN "Edge"
                WHEN ScenarioLower.StartsWith("word", StringComparison.OrdinalIgnoreCase) THEN "Word"
                WHEN ScenarioLower.StartsWith("excel", StringComparison.OrdinalIgnoreCase) THEN "Excel"
                WHEN ScenarioLower.StartsWith("powerpoint", StringComparison.OrdinalIgnoreCase) THEN "PowerPoint"
                ELSE "Unknown"
            END,
            // Different logic for other BaseApplication values
            CASE
                WHEN ProductLower IN ("bingchat", "bing_bcbv2_chat") THEN "Bing"
                WHEN ProductLower IN ("copilotapp", "bcbv2_copilotapp") THEN "Copilot"
                WHEN ProductLower.Contains("edge") THEN "Edge"
                WHEN ProductLower.Contains("teams") THEN "Teams"
                ELSE AppName
            END
        ) AS HostApplication_Name,
        // Similar pattern for App_Platform derivation
        IF(BaseApplication == "M365 Chat",
            CASE
                WHEN ScenarioLower.StartsWith("ccm", StringComparison.OrdinalIgnoreCase) THEN "Web"
                WHEN ScenarioLower.Contains("mobile") THEN "Mobile"
                WHEN ClientPlatformLower.Contains("win") OR ClientPlatformLower.Contains("mac") THEN "Desktop"
                WHEN ClientPlatformLower.Contains("web") THEN "Web"
                ELSE "Unknown"
            END,
            CASE
                WHEN ProductLower == "officeweb" THEN "Web"
                WHEN ProductLower == "outlookhub" THEN "Desktop"
                WHEN ScenarioLower.Contains("mobile") THEN "Mobile"
                WHEN ClientPlatformLower IN ("android", "ios") THEN "Mobile"
                ELSE ClientPlatform
            END
        ) AS App_Platform
    FROM InputData;
```

### Multi-Field Mapping Techniques

| Technique | Description | Example |
|-----------|-------------|---------|
| **IF/ELSE outer** | Branch by primary category | `IF(BaseApplication == "M365 Chat", ..., ...)` |
| **Nested CASE WHEN** | Multiple conditions per branch | Detailed mapping within each IF branch |
| **StringComparison** | Case-insensitive comparisons | `.StartsWith("teams", StringComparison.OrdinalIgnoreCase)` |
| **String.Contains** | Substring matching | `ProductLower.Contains("edge")` |
| **IN clause** | Match against list | `ScenarioLower IN ("web", "desktop")` |

---

## String Manipulation with Replace() Method Chaining Pattern

Use `.Replace()` for column transformation and normalization:

```scope
// Chain multiple Replace() calls to transform columns
OutputData =
    SELECT
        *.Replace(CorrelationId?.ToUpperInvariant() AS CorrelationId)
          .Replace(ClientRegion?.ToUpperInvariant() AS ClientRegion)
          .Replace(FeedbackType?.ToUpperInvariant() AS FeedbackType)
          .Replace(CitationCount < 0 ? (int?)null : (int?)CitationCount AS CitationCount)
          .Replace(FeedbackType == null 
                    ? FeatureActionType 
                    : FeedbackType == "POSITIVE" ? "IsLiked" : "IsDisliked" AS FeatureActionType)
          .Replace(Scenario == null 
                    ? string.Empty 
                    : Scenario.Trim().ToLowerInvariant() AS ScenarioLower)
          .Replace(ClientPlatform == null 
                    ? string.Empty 
                    : ClientPlatform.Trim().ToLowerInvariant() AS ClientPlatformLower)
          .Replace(Product == null 
                    ? string.Empty 
                    : Product.Trim().ToLower() AS ProductLower),
        // Add new columns alongside replacements
        ChatFCFR < 0 ? (int?)null : (int?)ChatFCFR AS LatencyInMs
    FROM InputData;
```

### Replace() Chain Patterns

| Pattern | Description | Example |
|---------|-------------|---------|
| **Uppercase normalize** | Standardize case | `.Replace(Col?.ToUpperInvariant() AS Col)` |
| **Null to default** | Replace null with default | `.Replace(Col ?? "" AS Col)` |
| **Negative to null** | Invalid values to null | `.Replace(Val < 0 ? null : Val AS Val)` |
| **Conditional remap** | Remap based on condition | `.Replace(Type == "A" ? "B" : Type AS Type)` |
| **Trim and normalize** | Clean whitespace | `.Replace(Col.Trim().ToLower() AS ColLower)` |

---

## Deduplication with ROW_NUMBER() OVER Pattern

Use ROW_NUMBER with PARTITION BY and ORDER BY for deduplication:

```scope
// Deduplicate to one row per (ObjectId + dimensions) combination
// Keep the earliest event based on Time, with secondary tiebreakers
TriedDedupped =
    SELECT *,
        ROW_NUMBER() OVER(
            PARTITION BY
                ObjectId,
                BaseApplication,
                HostApplication_Name,
                App_Platform,
                BusinessSource
            ORDER BY
                Time ASC,                     // Earliest time first
                TurnLevelCorrelationId ASC,   // Then by correlation
                CorrelationId ASC             // Final tiebreaker
        ) AS Rank
    FROM InputData
    WHERE FeatureActionType == "IsTried"
    HAVING Rank == 1;  // Keep only first row per partition
```

### Deduplication Patterns

| Pattern | Description | Use Case |
|---------|-------------|----------|
| **First event** | `ORDER BY Time ASC HAVING Rank == 1` | Keep earliest occurrence |
| **Last event** | `ORDER BY Time DESC HAVING Rank == 1` | Keep most recent |
| **By priority** | `ORDER BY Priority DESC, Time ASC` | Keep highest priority, earliest time |
| **Multi-column tiebreak** | `ORDER BY A ASC, B ASC, C ASC` | Deterministic ordering |

### PARTITION BY Best Practices

| Practice | Description |
|----------|-------------|
| **Entity columns** | Include user/entity identifiers |
| **Dimension columns** | Include dimensions that define uniqueness |
| **Exclude measures** | Don't partition by ActionCount, etc. |
| **Match output granularity** | Partition columns = output grouping |
