# DataValidation with ClickHouse Export - Reference

This document covers how to use the `DataValidationBuilder` for pipeline data validation, including the default ClickHouse export feature that automatically sends MetricDiff comparison results to DORA ClickHouse for querying.

---

## Overview

The `DataValidationBuilder` compares **production** data vs **test** data for a pipeline, calculating metric differences (MetricDiff). By default, it also exports these results to ClickHouse via DORA, making them queryable through SQL.

**Key components:**
- `DataValidationBuilder` - Main builder class (from `@labs/alwayson`)
- `createDataValidationConfig()` - Type-safe config factory
- `constructStreamRead()` - Helper for building stream paths with datetime patterns

---

## Configuration

### DataValidationParameterConfig

```typescript
interface DataValidationParameterConfig {
    name: string;                          // Dataset name (used in paths and table names)
    enabled: boolean;
    dataBoundaries: ("ROW" | "EUDB")[];
    startTime: string;                     // ISO 8601 start time
    frequency: string;                     // "Hour" | "Day" | "Weekly" | "Monthly"
    audience: string;                      // "Commercial" | "Consumer" | etc.
    icmTeam: string;                       // ICM team for alerts
    unionAllDimensionDifferences: boolean; // Union dimension diffs across observations
    ignoreSuccessJoin: boolean;            // Filter out matching rows
    inputs: {
        prodPath: string;                  // Production stream path (use constructStreamRead)
        testPath: string;                  // Test stream path (use constructStreamRead)
        inputArguments?: Record<string, string>;
    };
    schema: DataValidationColumnSchema[];  // Column definitions
    observations: {
        name: string;                      // Observation name (e.g., "RowCompare")
        metrics: {
            columnName: string;            // Source column
            aggregationMethod: "count" | "countDistinct" | "sum" | "nullRate" | "uniquenessRate" | "rangeCheck" | "formatCheck";
            outputColumnName: string;      // Output column name
            formatPattern?: string;        // For formatCheck: substring to search for
            rangeMin?: number;             // For rangeCheck: min value (inclusive)
            rangeMax?: number;             // For rangeCheck: max value (inclusive)
        }[];
        dimensions: string[];              // Dimension columns for grouping
    }[];
    enableClickhouseExport?: boolean;      // Default: true (auto-exports to ClickHouse)
    clickhouseTablePrefix?: string;        // Default: "data_validation"
    // Tracker dependencies are auto-derived from inputs.prodPath/testPath
}
```

### Aggregation Method Reference

| Method | Category | Output Type | Description |
|--------|----------|-------------|-------------|
| `count` | Volume | `long` | Count of non-null values |
| `countDistinct` | Volume | `long` | Count of distinct values |
| `sum` | Volume | original type | Sum of numeric values |
| `nullRate` | Quality | `double` (0-100) | % of rows where column is null/empty/-1 sentinel |
| `uniquenessRate` | Quality | `double` (0-100) | countDistinct / count × 100 |
| `rangeCheck` | Quality | `double` (0-100) | % of rows where value is between rangeMin and rangeMax |
| `formatCheck` | Quality | `double` (0-100) | % of rows where string contains formatPattern |

### ClickHouse Export Behavior

| Config | Default | Effect |
|--------|---------|--------|
| `enableClickhouseExport` | `true` | MetricDiff results auto-exported to ClickHouse |
| `clickhouseTablePrefix` | `"data_validation"` | ClickHouse table name prefix |
| Set `enableClickhouseExport: false` | - | Disables ClickHouse export entirely |

**Table naming convention:**
- Test ADF: `{userAlias}_{adfName}_{version}_{clickhouseTablePrefix}_{datasetName}_{observationName}`
- Production: `{AdfGroupName}_{version}_{clickhouseTablePrefix}_{datasetName}_{observationName}`

Example: `chongdihuang_CHExportTest_1_ntest_data_validation_chexporttest_rowcompare`

---

## Test File Template

### Basic DataValidation Test with ClickHouse Export

```typescript
import { dateTime } from "@nitro/nitro";
import { constructStreamRead } from "@labs/alwayson/lib/src/PipelineBuilders/DataValidation/functions";
import { DataValidationBuilder, createDataValidationConfig } from "@labs/alwayson";
import type { Partition } from "@labs/alwayson";
import BizChatAVBuilder from "@alwaysOn/configs/BizChat/AV/BizChat_AV";
import workspace from "@workspace";
import { context } from "@alwaysOn/index";

const startTime = "2026-02-18T00:00:00Z";
const testStartDt = dateTime.utc(2026, 2, 18, 0);
const testEndDt = dateTime.utc(2026, 2, 18, 2); // 2-hour window

// TODO: replace with your alias and test name
const USER_ALIAS = "youralias";
const TEST_NAME = "MyValidationTest";

const AV_STREAM = "Publish/Usage/User/Neutral/Actions/Feature/BizChatCopilotHourly/Streams/v1/%Y/%m/%d/BizChatCopilotHourlyCook_Dst_%Y_%m_%d_%h.ss";
const PROD_PATH = `/shares/IDEAs.Prod.Data/${AV_STREAM}`;
const TEST_PATH = `/shares/IDEAs.Prod.Data/Users.General/${USER_ALIAS}/${TEST_NAME}/${AV_STREAM}`;

// IMPORTANT: Pass createDataValidationConfig() directly inline to DataValidationBuilder.
// Do NOT store in an intermediate `const config = ...` variable — the `as const` assertion
// on `schema` produces a readonly tuple that is incompatible with DataValidationColumnSchema[]
// when the result is assigned to a typed variable.
const validation = new DataValidationBuilder(
    createDataValidationConfig({
        name: TEST_NAME,
        enabled: true,
        dataBoundaries: ["ROW"],
        startTime: startTime,
        icmTeam: "IDEAS\\MyTeam",
        frequency: "Hour",
        audience: "Neutral",
        unionAllDimensionDifferences: true,
        ignoreSuccessJoin: false,
        enableClickhouseExport: true,
        clickhouseTablePrefix: "ntest_data_validation",
        inputs: {
            prodPath: constructStreamRead(PROD_PATH),
            testPath: constructStreamRead(TEST_PATH),
        },
        observations: [
                        {
                name: "VolumeCheck",
                metrics: [
                    { columnName: "Name", aggregationMethod: "count", outputColumnName: "RowCount" },
                    { columnName: "UserId", aggregationMethod: "countDistinct", outputColumnName: "UserCount" },
                ],
                dimensions: ["Application", "App_Platform"],
            },
            {
                name: "QualityCheck",
                metrics: [
                    { columnName: "UserId", aggregationMethod: "nullRate", outputColumnName: "UserIdNullRate" },
                    { columnName: "Application", aggregationMethod: "uniquenessRate", outputColumnName: "AppUniqueness" },
                    { columnName: "Count", aggregationMethod: "rangeCheck", outputColumnName: "CountInRange", rangeMin: 0, rangeMax: 1000000 },
                    { columnName: "Application", aggregationMethod: "formatCheck", outputColumnName: "AppFormatCheck", formatPattern: "Copilot" },
                ],
                dimensions: ["Application", "App_Platform"],
            }
        ],
        schema: [
            { name: "Time", type: "DateTime" },
            { name: "Application", type: "string" },
            { name: "App_Platform", type: "string" },
            { name: "UserId", type: "string" },
            { name: "Name", type: "string" },
            { name: "Count", type: "long?" }
        ] as const,
    }),
    context
);

// Deploy: register datasets + entities, then test
import { TumblingWindowPipeline, ScopeConnector } from "@nitro/nitro";
import type { Partition } from "@labs/alwayson";

const buildResult = (validation as any)._build();
const allEntities = buildResult.entities || [];
const datasets = buildResult.datasets || [];

// Register datasets and entities in workspace (required for DataValidationBuilder)
datasets.forEach((ds: any) => workspace.add(ds, ["ROW"]));
allEntities.forEach((eg: any) => {
    if (eg.entity instanceof TumblingWindowPipeline || eg.entity instanceof ScopeConnector) {
        workspace.add(eg.entity, eg.partitions);
    }
});

// Include upstream pipeline entities (e.g., AV builder) if needed
const avEntities = BizChatAVBuilder.getEntities();

workspace.dev((env) => {
    [...allEntities, ...avEntities].forEach((eg: any) => {
        (eg.partitions || ["ROW"]).forEach((p: Partition) => env.scaffold(eg.entity, p));
    });
    env.test("MyValidationTest", [...allEntities, ...avEntities].map((eg: any) => ({
        entity: eg.entity,
        startTime: testStartDt,
        endTime: testEndDt,
        partitions: eg.partitions || ["ROW"],
    })));
});
```

### Key Points

1. **`constructStreamRead()`** wraps the path for SCOPE EXTRACT statement (uses `AddMinutes(-1)` for exclusive-to-inclusive datetime range)
2. **`constructViewStartTimeEndTime()`** wraps a `.view` path with `VIEW ... PARAMS(StartTime, EndTime)`. The builder auto-detects `.view` paths and creates separate isolated activity pipelines to avoid SCOPE's same-filename collision.
3. **`testPath`** should point to your test ADF's output (insert `Users.General/{alias}/{testName}/` after `/shares/IDEAs.Prod.Data/`)
4. **Tracker dependency is automatic** — the connector auto-extracts the stream path from `inputs.testPath`/`inputs.prodPath` and sets `dependsOn` with `builder.waitFor()` per partition
5. **`_build()` + `workspace.add()`** is required to register datasets — `getEntities()` alone doesn't include StructuredStream datasets needed by the Nitro framework
6. **Include upstream pipeline** (e.g., `BizChatAVBuilder`) in the test plan so it produces test data
7. **`ignoreSuccessJoin: false`** — use when prod and test data are identical (e.g., re-cooking same upstream). With `true`, identical data produces 0 MetricDiff rows → empty Parquet → CHExport fails
8. **Test window**: Use 1-2 hours for hourly pipelines to minimize COGS

---

## Deployment

```bash
cd sources/dev/NitroUMDP
npx cross-env NODE_ENV=dev_on_demand tsx change_tests/{testFolder}/src/dev.ts
```

> ⚠️ **MANDATORY: Never commit `change_tests/` to git.** The `change_tests/` folder contains local test configs and scaffold output that are developer-specific. Always exclude it before pushing:
> ```bash
> # Verify change_tests is not staged
> git status sources/dev/NitroUMDP/change_tests/
> # If accidentally staged, unstage it
> git reset -- sources/dev/NitroUMDP/change_tests/
> ```

---

## Pipeline Execution Flow

### Stream Mode (default — `constructStreamRead`)

When using `constructStreamRead()` for prod/test paths:

```
Prod_Stream_Connector ─┐
Test_Stream_Connector ─┤→ Validation → CH Export
```

1. **Prod/Test_Stream_Connector** — ScopeConnectors that EXTRACT from StructuredStream files
2. **Validation Pipeline** — Reads connectors, computes MetricDiff, writes results
3. **CH Export Pipeline** — Reads MetricDiff, converts to Parquet, ingests into ClickHouse

### View Mode (auto-detected from `.view` paths)

When inputs use `constructViewStartTimeEndTime()` with `.view` paths, the builder auto-creates isolated pipelines:

```
Prod_View_Connector → Prod_Act → Prod_Dst (stream) ─┐
Test_View_Connector → Test_Act → Test_Dst (stream) ─┤→ Validation → CH Export
```

1. **Prod/Test_View_Connector** — ScopeConnectors that read VIEW in isolated SCOPE compilation
2. **Prod/Test_Act** — Pipelines that write view output to StructuredStream datasets
3. **Validation Pipeline** — Reads datasets directly (no stream connector, no WFD)
4. **CH Export Pipeline** — Same as stream mode

The CH export pipelines are **standalone** and wait for the Validation pipeline's MetricDiff output via Nitro's **tracker dependency system**.

---

## Querying ClickHouse Results

### Via MCP Tool (submit_clickhouse_query)

After pipeline succeeds and DORA ingestion completes (~5 min after pipeline):

```javascript
// For test ADF tables, use Superset endpoint
submit_clickhouse_query({
    sql: "SELECT * FROM OFD.{table_name} ORDER BY process_date DESC LIMIT 10",
    doraEndpoint: "Superset"    // REQUIRED for test ADF tables
})
```

**IMPORTANT - DORA Endpoint Selection:**

| Scenario | `doraEndpoint` | Why |
|----------|---------------|-----|
| **Test ADF / CH export validation** | `"Superset"` | Only `dora-superset.microsoft.com` sees test tables |
| **Production dataset queries** | `"Dashboards"` (default) | `dora-dashboards.core.microsoft.com` for production |

### Via DORA SQL Lab (Browser)

Navigate to `https://dora-superset.microsoft.com/dora/sqllab/` and run:

```sql
-- Find your test tables
SHOW TABLES FROM OFD LIKE '%youralias%'

-- Query MetricDiff results
SELECT 
    process_date,
    Application,
    FeatureName,
    JoinType,
    ActionCount,
    right_ActionCount,
    RowCount,
    right_RowCount
FROM OFD.{table_name}
ORDER BY process_date DESC
```

### Understanding MetricDiff Results

| Column | Meaning |
|--------|---------|
| `JoinType` | `"Success"` = matched, `"TestExceptProd"` = in test only, `"ProdExceptTest"` = in prod only |
| `{metric}` | Production metric value |
| `right_{metric}` | Test metric value |
| `Audience` | Data audience (Commercial, etc.) |
| `DataBoundary` | Partition (ROW, EUDB) |

---

### Quality Metrics in ClickHouse

Quality metrics appear as `Float64` columns (percentage 0-100):

```sql
-- Compare null rates between prod and test per dimension
SELECT
    Application, App_Platform, JoinType,
    RowCount, right_RowCount,
    UserIdNullRate, right_UserIdNullRate,
    AppUniqueness, right_AppUniqueness,
    CountInRange, right_CountInRange
FROM OFD.{table_name}
WHERE JoinType = 'Success'
ORDER BY abs(UserIdNullRate - right_UserIdNullRate) DESC

-- Find dimensions where null rate spiked > 1% between prod and test
SELECT Application, App_Platform,
    UserIdNullRate AS ProdNullRate,
    right_UserIdNullRate AS TestNullRate,
    abs(UserIdNullRate - right_UserIdNullRate) AS NullRateDiff
FROM OFD.{table_name}
WHERE JoinType = 'Success'
  AND abs(UserIdNullRate - right_UserIdNullRate) > 1.0
ORDER BY NullRateDiff DESC
```

## Verifying DORA Ingestion

If ClickHouse table is empty or not found, check DORA ingestion status via Kusto:

```kql
// Check DORA ingestion logs
AdfActivityLogs
| where DataFactoryName contains "{testAdfName}"
| where ActivityName contains "CHIngest"
| where Timestamp > ago(1d)
| project Timestamp, ActivityName, Status, Input, Output
| order by Timestamp desc
```

Look for `Status: Succeeded` and check the `Input` field for the table name.

---

## Troubleshooting

### Activity Name Too Long

**Error:** Activity name exceeds 50 characters  
**Solution:** Names are auto-prefixed with `DV_` + `CHTransform_` / `CHIngest_`. Keep `name` + `observation.name` short.

### Nullable Type Mismatch (long vs long?)

**Error:** `'long' cannot be cast from 'long?'`  
**Cause:** `fullOuter` join produces nullable columns. The ClickHouse export's Transform activity uses `query.read()` which generates EXTRACT statements enforcing exact types.  
**Solution:** Already fixed in builder - MetricDiff datasets use `column.long("None", { nullable: true })` for count/countDistinct metrics.

### Table Not Found on ClickHouse

**Cause:** Using wrong DORA endpoint  
**Solution:** Test ADF tables only visible on `dora-superset.microsoft.com`. Use `doraEndpoint: "Superset"` in MCP tool or browse to `https://dora-superset.microsoft.com/dora/sqllab/`.

### DORA Ingestion Failed

**Error:** `FileNotFoundError: abfss://assets/local/...parquet not found`  
**Cause:** CHTransform activity didn't produce Parquet output (likely Validation pipeline hasn't completed yet)  
**Solution:** Verify the DataValidation pipeline succeeded first — CH export pipelines wait for its output via tracker dependencies. Check tracker status if the CH export pipeline triggers before data is ready.

### Same-Filename View Collision (E_CSC_USER_SAMERESOURCEWITHDIFFERENTPATH)

**Error:** `Script contains two different resources with identical file name: 'CUUDBase.view'`
**Cause:** Both prod and test inputs reference `.view` files with the same filename from different paths — SCOPE compiles them together in the validation activity and rejects the duplicate.
**Solution:** The builder auto-detects `.view` paths and creates separate isolated activity pipelines. Just use `constructViewStartTimeEndTime()` for inputs:

```typescript
createDataValidationConfig({
    // ...
    inputs: {
        prodPath: constructViewStartTimeEndTime(PROD_VIEW),
        testPath: constructViewStartTimeEndTime(TEST_VIEW),
    },
})
```

### Disabling ClickHouse Export

If ClickHouse export causes issues in a DataValidation config, disable it:

```typescript
const config = createDataValidationConfig({
    // ... other config
    enableClickhouseExport: false,  // Disables CH export
});
```
