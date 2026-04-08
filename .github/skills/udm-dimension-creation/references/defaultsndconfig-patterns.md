# DefaultSNDConfigResources.ts Patterns

## Notes

- New dimensions must be wired into `DefaultSNDConfigResources.ts`. `DefaultSNDConfig.ts` is deprecated and should not be modified for new dimensions.
- Standard dimensions use `_Int` suffix for entity naming consistency. This is the default behavior of `StandardDimensionBuilder`.
- Entity naming format: `DimMap_{DimensionName}_Int` and `IDEAS{DimensionName}_Int`. The `_Int` suffix is automatically added by `StandardDimensionBuilder` to distinguish internal dimension mapping entities from external dimension references.

## Mapping Resource Entry (DefaultMappingResourcesDataInterface / AppendMappingResourcesDataInterface)

```json
{
    "name": "DimMap_{DimensionName}_Int",
    "version": 1,
    "columns": ["{JoinKeyColumn}", "{DimensionName}Key"],
    "variableName": "DimMap_{DimensionName}_Int"
}
```

## Standard Dimension Entry (DefaultStandardDimensions / AppendStandardDimensions)

### Pattern A: HashKey-based (multi-column joins)
```json
{
    "name": "{DimensionName}Key",
    "type": "long",
    "privacyCategory": "None",
    "columnDescription": "Key of {DimensionName} dimension...",
    "mappingLogic": {
        "mode": "LookUp",
        "mappingSource": "DimMap_{DimensionName}_Int",
        "joinKey": "HashKey",
        "joinKeyLogic": "DimensionUtils.ComputeHashForStringArray({Col1}, {Col2})",
        "broadcastJoin": true,
        "defaultValue": "DimensionUtils.GetDimensionLongKey({FallbackColumn})",
        "sourceColumns": ["{Col1}", "{Col2}"]
    }
}
```

### Pattern B: GetDimensionLongKey-based (single-column joins) - PREFERRED
```json
{
    "name": "{DimensionName}Key",
    "type": "long",
    "privacyCategory": "None",
    "columnDescription": "Key of {DimensionName} dimension...",
    "mappingLogic": {
        "mode": "LookUp",
        "mappingSource": "DimMap_{DimensionName}_Int",
        "joinKey": "DimensionUtils.GetDimensionLongKey({JoinKeyColumn})",
        "joinKeyLogic": "DimensionUtils.GetDimensionLongKey({SourceColumn})",
        "broadcastJoin": true,
        "defaultValue": "DimensionUtils.GetDimensionLongKey({SourceColumn})",
        "sourceColumns": ["{SourceColumn}"]
    }
}
```

> **⚠️ CRITICAL: sourceColumns Must Match Pipeline Schema**
> 
> The `{SourceColumn}` in `sourceColumns` **MUST match the actual column name in the consuming pipeline's schema**, NOT the DimMap table's column name.
>
> **Example:** ProductCategory dimension
> - DimMap table has column: `RawProductCategory` (used as join key in the DimMap)
> - BizChat pipeline has column: `ProductCategory`
> - **Correct** `sourceColumns`: `["ProductCategory"]` (matches pipeline schema)
> - **Wrong** `sourceColumns`: `["RawProductCategory"]` (DimMap column name, NOT in pipeline)
>
> **Why this matters:** The SND config generator (`SNDConfigGenerator.ts`) filters out dimensions where `sourceColumns` entries don't exist in the pipeline schema:
> ```typescript
> if (!standardDimension.mappingLogic.sourceColumns.every(item => schema.includes(item))) {
>     return undefined;  // Dimension silently excluded!
> }
> ```
>
> **Consequence:** If `sourceColumns` doesn't match, the dimension key will silently NOT be generated in the output - no error, no warning.

### Parameter Definitions

| Parameter | Source | Description |
|-----------|--------|-------------|
| `{JoinKeyColumn}` | DimMap table | Column name in the DimMap table used as the lookup key |
| `{SourceColumn}` | **Pipeline schema** | Column name in the **consuming pipeline's data** (e.g., `ProductCategory` in BizChat) |

> **Note:** `{JoinKeyColumn}` and `{SourceColumn}` are often different:
> - `{JoinKeyColumn}`: What's in the DimMap CSV/table (e.g., `RawProductCategory`)
> - `{SourceColumn}`: What's in the pipeline data (e.g., `ProductCategory`)
