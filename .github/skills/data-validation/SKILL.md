---
name: data-validation
description: >
  DataValidationBuilder pipelines: compare prod vs test structured streams using MetricDiff
  aggregations (count, countDistinct, sum) with JoinType output and optional DORA ClickHouse
  export. Uses constructStreamRead and createDataValidationConfig from @labs/alwayson.
  NOT for ad-hoc ClickHouse queries (use clickhouse-validation) or new data pipelines (use
  data-onboarding). USE WHEN user mentions: DataValidation, DataValidationBuilder, MetricDiff
  pipeline, compare prod vs test streams, constructStreamRead, data validation config, or
  wants to verify test pipeline output matches production.
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "1.0.0"
  works-best-at: NitroUMDP
  telemetry: "required"
  categories:
    - "Data Engineering"
    - "Testing"
  howitworks: >
    Guides creation of DataValidation pipelines using the AlwaysOn DataValidationBuilder.
    Compares production vs test stream data by computing MetricDiff (count, countDistinct, sum)
    across user-defined dimensions. Optionally exports results to DORA ClickHouse for SQL querying.
    Covers config creation, deployment, and result verification.
  usageexample: >
    create data validation for BizChat AV, compare prod vs test output,
    validate pipeline after dimension change, export MetricDiff to ClickHouse,
    query validation results in DORA
  feature: >
    DataValidation pipeline creation, MetricDiff comparison, ClickHouse export,
    DORA SQL querying, test vs prod comparison, dimension-level validation
  demo_videos:
    - title: "Data Validation E2E Demo"
      url: "https://microsoft.sharepoint.com/:v:/r/teams/MicrosoftIDEAs/IDEAsAvengers/Specs/FY26%20Specs/IDEAS%20DE%20DataX/Videos/data_validation_demo.mp4?csf=1&web=1&e=eov07c"
      embedUrl: "https://microsoft.sharepoint.com/teams/MicrosoftIDEAs/_layouts/15/embed.aspx?UniqueId=eb8e46e4-0f67-46fe-87bb-d9103c346caa&embed=%7B%22ust%22%3Atrue%2C%22hv%22%3A%22CopyEmbedCode%22%7D&referrer=StreamWebApp&referrerScenario=EmbedDialog.Create"
---

# Data Validation

## 📊 Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name data-validation --action read-skill
```

## Overview

Create `DataValidationBuilder` pipelines that compare **production** vs **test** data, computing MetricDiff with automatic ClickHouse export for SQL-based result analysis.

**Key components:**
- `DataValidationBuilder` + `createDataValidationConfig()` from `@labs/alwayson`
- `constructStreamRead()` for stream paths, `constructViewStartTimeEndTime()` for view paths
- Auto ClickHouse export via DORA for queryable results
- Auto view isolation: `.view` paths are detected and isolated into separate SCOPE pipelines

## When to Use

- After deploying a test pipeline, need to compare its output against production
- Validating a dimension change, schema migration, or logic update
- Need MetricDiff (count/countDistinct/sum) grouped by dimensions
- Want results queryable in DORA ClickHouse SQL Lab

## Quick Start

### 1. Create Validation Config

```typescript
import { DataValidationBuilder, createDataValidationConfig } from "@labs/alwayson";
import { constructStreamRead } from "@labs/alwayson/lib/src/PipelineBuilders/DataValidation/functions";
import { DateTime } from "luxon";
import workspace from "@workspace";
import { context } from "@alwaysOn/index";

const PROD_PATH = "/shares/IDEAs.Prod.Data/Publish/Usage/.../Streams/v1/%Y/%m/%d/MyDataset_%Y_%m_%d_%h.ss";
const TEST_PATH = "/shares/IDEAs.Prod.Data/Users.General/youralias/MyTest/Publish/Usage/.../Streams/v1/%Y/%m/%d/MyDataset_%Y_%m_%d_%h.ss";

const validation = new DataValidationBuilder(
    createDataValidationConfig({
        name: "MyTest",
        enabled: true,
        dataBoundaries: ["ROW"],
        startTime: "2026-02-18T00:00:00Z",
        frequency: "Hour",
        audience: "Commercial",
        icmTeam: "IDEAS\\MyTeam",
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
            { name: "Count", type: "long?" },
        ] as const,
    }),
    context
);

// Deploy: register datasets + entities in workspace, then test
import { TumblingWindowPipeline, ScopeConnector } from "@nitro/nitro";
import type { Partition } from "@labs/alwayson";

const buildResult = (validation as any)._build();
const allEntities = buildResult.entities || [];
const datasets = buildResult.datasets || [];

// Register datasets and entities in workspace
datasets.forEach((ds: any) => workspace.add(ds, ["ROW"]));
allEntities.forEach((eg: any) => {
    if (eg.entity instanceof TumblingWindowPipeline || eg.entity instanceof ScopeConnector) {
        workspace.add(eg.entity, eg.partitions);
    }
});

workspace.dev((env) => {
    allEntities.forEach((eg: any) => {
        (eg.partitions || ["ROW"]).forEach((p: Partition) => env.scaffold(eg.entity, p));
    });
    env.test("MyValidationTest", allEntities.map((eg: any) => ({
        entity: eg.entity,
        startTime: DateTime.utc(2026, 2, 18, 0),
        endTime: DateTime.utc(2026, 2, 18, 2),
        partitions: eg.partitions || ["ROW"],
    })));
});
```

### 2. Deploy

```bash
cd sources/dev/NitroUMDP
npx cross-env NODE_ENV=dev_on_demand tsx change_tests/{testFolder}/src/dev.ts
```

### 3. Query Results in ClickHouse

After pipeline succeeds (~5 min for DORA ingestion):

```sql
-- Find your test tables (use DORA Superset for test ADF tables)
SHOW TABLES FROM OFD LIKE '%youralias%'

-- Query MetricDiff
SELECT process_date, Application, JoinType, RowCount, right_RowCount
FROM OFD.{table_name}
ORDER BY process_date DESC
```

**DORA Endpoint:** Use `"Superset"` for test ADF tables, `"Dashboards"` for production.

## Key Concepts

| Concept | Description |
|---------|-------------|
| `constructStreamRead()` | Wraps path for SCOPE EXTRACT (uses `AddMinutes(-1)` for range) |
| `constructViewStartTimeEndTime()` | Wraps `.view` path with `VIEW ... PARAMS(StartTime, EndTime)` — builder auto-detects and creates isolated pipelines |
| `testPath` | Insert `Users.General/{alias}/{testName}/` after `/shares/IDEAs.Prod.Data/` |
| `ignoreSuccessJoin` | `false` keeps matched rows; `true` filters them out (use `false` for identical data) |
| `enableClickhouseExport` | Default `true`; creates CHTransform + CHIngest pipelines per observation |
| Tracker dependency | Automatic — CH export waits for Validation pipeline via trackers |

### Quality Metrics Reference

| Method | What It Computes | Config Fields | Output |
|--------|-----------------|---------------|--------|
| `nullRate` | % of rows where column is null/empty | — | `double` 0-100 |
| `uniquenessRate` | `countDistinct / count * 100` | — | `double` 0-100 |
| `rangeCheck` | % of rows where value is between min and max | `rangeMin`, `rangeMax` | `double` 0-100 |
| `formatCheck` | % of rows where value contains the pattern | `formatPattern` | `double` 0-100 |

**Note:** `nullRate` is type-aware — for string columns it checks `isNullOrEmpty()`, for numeric columns it checks the sentinel value `-1` (set by `standardizedValues()`).

**Note:** `formatCheck` uses `contains()` (substring match), not regex. For pattern like "Copilot", it checks if the string contains "Copilot" anywhere.

| MetricDiff Column | Meaning |
|-------------------|---------|
| `JoinType` | `"Success"` = matched, `"TestExceptProd"` = test only, `"ProdExceptTest"` = prod only |
| `{metric}` | Production metric value |
| `right_{metric}` | Test metric value |

## ⚠️ Common Issues

| Error | Cause | Solution |
|-------|-------|----------|
| Activity name too long | `name` + `observation.name` > 50 chars | Shorten names |
| `long` vs `long?` mismatch | fullOuter join produces nullable cols | Fixed in builder — uses nullable types |
| Table not found in ClickHouse | Wrong DORA endpoint | Use `doraEndpoint: "Superset"` for test tables |
| DORA ingestion failed | CHTransform has no Parquet output | Ensure DataValidation pipeline succeeded first |
| DLL mismatch or conflict | Stale DLLs or multiple versions | See **nitro-test** skill > "Diagnosing Failed SCOPE Jobs" |
| SCOPE job compilation error | Various `E_CSC_USER_*` errors | Query `ADFActivityRunLogs` in Kusto or use `mcp__alwayson-mcp__get_job_detail` — see **nitro-test** skill |

## Reference

- [Full DataValidation + ClickHouse Reference](references/data-validation-clickhouse.md) — Complete config details, templates, troubleshooting

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "data validation", "validate data", "MetricDiff"
- "compare prod vs test", "compare pipeline output"
- "create data validation pipeline"
- "ClickHouse export validation", "DORA validation"
- "verify test data"

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Create | "Create data validation for BizChat AV" | Generate DataValidationBuilder config |
| Query | "Query validation results in ClickHouse" | Use submit_clickhouse_query with Superset endpoint |
| Debug | "Validation table not found" | Check DORA endpoint, verify pipeline succeeded |

### Known Limitations

- ClickHouse export requires DORA ingestion (~5 min delay after pipeline)
- Test ADF tables only visible via `dora-superset.microsoft.com` endpoint
- DataValidation requires manual `_build()` + `workspace.add()` for datasets — `.test()` alone doesn't register StructuredStream datasets
- `nitro.env` must exist (run `yarn init` or create manually with `NITRO_USER_NAME=youralias`)
