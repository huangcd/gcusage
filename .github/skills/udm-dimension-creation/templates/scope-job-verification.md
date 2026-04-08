# SCOPE Job Verification Template

Use this template to verify dimension data after test deployment via `mcp_alwayson-mcp_submit_job`.

> **Note**: Standard dimensions use `_Int` suffix for entity names (e.g., `DimMap_InputMethod_Int`, `IDEASInputMethod_Int`). This is the default behavior of `StandardDimensionBuilder`.

## View Path Format

After test deployment, the views are published to:

```
/shares/IDEAs.Prod.Data/Users.General/{userAlias}/{TestId}/Publish/Standards/Dimensions/Neutral/IDEAS{DimensionName}/Views/v1/
```

Where:
- `{userAlias}`: Your alias (e.g., `chongdihuang`)
- `{TestId}`: Extracted from test ADF name. ADF naming format is `{alias}{testid}-{region}`, we need the `testid` part.
  - Example: ADF name `chongdihuangIDEASProductCategoryV1-ROW` → TestId = `IDEASProductCategoryV1`
  - This is defined by `env.test("testid", [...])` in the TypeScript file
- `{DimensionName}`: Dimension name (e.g., `InputMethod`, `ProductCategory`)

## Two Views to Verify

| View | Purpose | Contains |
|------|---------|----------|
| `DimMap_{DimensionName}.view` | Dimension mapping lookup | JoinKeyColumn + NormalizedColumn + Key |
| `IDEAS{DimensionName}.view` | Main dimension reference | NormalizedColumn + Key only |

## Submit Job Parameters

When calling `mcp_alwayson-mcp_submit_job`, use these parameters:

> **⚠️ IMPORTANT**: Use `StructuredStream` format (`.ss` files) instead of CSV. This enables row count retrieval via `get_job_output_metadata`.

```typescript
{
    jobName: "Verify_IDEAS{DimensionName}_Test",
    script: `DimMapData = VIEW "/shares/IDEAs.Prod.Data/Users.General/{userAlias}/{TestName}/Publish/Standards/Dimensions/Neutral/IDEAS{DimensionName}/Views/v1/DimMap_{DimensionName}_Int.view";

DimensionData = VIEW "/shares/IDEAs.Prod.Data/Users.General/{userAlias}/{TestName}/Publish/Standards/Dimensions/Neutral/IDEAS{DimensionName}/Views/v1/IDEAS{DimensionName}_Int.view";`,
    outputs: [
        { variableName: "DimMapData", fileName: "DimMapData.ss", outputFormat: "StructuredStream" },
        { variableName: "DimensionData", fileName: "DimensionData.ss", outputFormat: "StructuredStream" }
    ],
    tokenAllocation: 1
}
```

## Example: InputMethod

For a dimension named `InputMethod` with test name `IDEASInputMethodV1Test`:

**Script:**
```scope
DimMapData = VIEW "/shares/IDEAs.Prod.Data/Users.General/chongdihuang/IDEASInputMethodV1Test/Publish/Standards/Dimensions/Neutral/IDEASInputMethod/Views/v1/DimMap_InputMethod_Int.view";

DimensionData = VIEW "/shares/IDEAs.Prod.Data/Users.General/chongdihuang/IDEASInputMethodV1Test/Publish/Standards/Dimensions/Neutral/IDEASInputMethod/Views/v1/IDEASInputMethod_Int.view";
```

**MCP Tool Call:**
```
mcp_alwayson-mcp_submit_job:
  jobName: "Verify_IDEASInputMethod_Test"
  script: (as above)
  outputs:
    - variableName: "DimMapData"
      fileName: "DimMapData.ss"
      outputFormat: "StructuredStream"
    - variableName: "DimensionData" 
      fileName: "DimensionData.ss"
      outputFormat: "StructuredStream"
  tokenAllocation: 1
```

## Validation via Output Metadata (RECOMMENDED)

> **⚠️ DO NOT submit a separate count job.** Use `get_job_output_metadata` to check row counts directly.

After the verification job completes:

### Step 1: Get Output Metadata

```
mcp_alwayson-mcp_get_job_output_metadata:
  jobId: "{verification-job-id}"
  outputFileName: "DimMapData.ss"
```

### Step 2: Check Row Counts

The response contains the row count in `detailedRowCount`:

```json
{
  "totalStreamLength": 166817,
  "streamSchema": {
    "columns": [
      { "name": "JoinKeyColumn", "dataTypeName": "string" },
      { "name": "NormalizedColumn", "dataTypeName": "string" },
      { "name": "Key", "dataTypeName": "long" }
    ]
  },
  "detailedRowCount": {
    "rowCount": 53  // <-- This is the row count
  }
}
```

Repeat for `DimensionData.ss` with `outputFileName: "DimensionData.ss"` to verify unique dimension value count.

### Expected Values

| Output | Expected Row Count | Source |
|--------|-------------------|--------|
| DimMapData | CSV rows - 1 (excluding header) | Count lines in CSV minus 1 |
| DimensionData | Unique normalized values | Count distinct values in column 2 |

**Example**: For a CSV with 54 lines (1 header + 53 data rows) and 8 unique normalized values:
- DimMapData rowCount = 53
- DimensionData rowCount = 8

## Validation Checklist

After job completes:
- [ ] Job state is `Ended` with result `Succeeded`
- [ ] Output metadata retrieved successfully via `mcp_alwayson-mcp_get_job_output_metadata`
- [ ] DimMapData row count matches CSV data rows (excluding header)
- [ ] DimensionData row count = unique normalized values count
- [ ] No compile or runtime errors in job

## Common Issues

| Issue | Cause | Solution |
|-------|-------|----------|
| `E_CFE_USER_RESOURCENOTFOUND` | View file not found | Check path format, wait for ADF pipeline to complete |
| `E_STORE_USER_FILENOTFOUND` | Path doesn't exist | Verify test deployment succeeded, check userAlias and TestName |
| Row count mismatch | CSV has duplicates or missing rows | Review CSV file for data quality |
| Job graph unavailable | Job still running | Wait for job to reach `Ended` state |
