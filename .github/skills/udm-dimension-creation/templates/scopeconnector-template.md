# MetaConfig JSON Template for Standard Dimensions

Use this template when creating a new standard dimension MetaConfig JSON file.

> **⚠️ IMPORTANT**: 
> 1. **ASK USER to confirm the `schedule.startDate`** before using. This determines when the dimension data pipeline starts running in production.
> 2. Set `pipeline.startDate` to the same as `schedule.startDate`.
> 3. Set `pipeline.unmatchedStartDate` to one month after `startDate`.

> **⚠️ CRITICAL: Column Naming Rule**
>
> The `joinKeyColumn` name **MUST be different** from `dimensionName`.
>
> | Scenario | JoinKeyColumn | DimensionName | Result |
> |----------|---------------|---------------|--------|
> | ❌ BAD | `ProductCategory` | `ProductCategory` | `DUPLICATE_COLUMNS_ADDED` error |
> | ✅ GOOD | `ProductCategoryOrigin` | `ProductCategory` | Works correctly |
> | ✅ GOOD | `ChatMode` | `InputMethod` | Works correctly |
>
> **Naming Convention**: If the join key and dimension have the same base name, append `Origin` or `Raw` to the join key column name.

**Path**: `src/AlwaysOn/configs/StandardDimension/IDEAS{DimensionName}_MetaConfig.json`

```json
{
    "$schema": "https://pipelinestudioschema.azureedge.net/meta/standarddimension.v2.json",
    "templateName": "StandardDimension_V2",
    "dataBoundaries": ["ROW", "EUDB"],
    "properties": {
        "name": "IDEAS{DimensionName}",
        "enabled": true,
        "dimensionName": "{DimensionName}",
        "version": 1,
        "state": "Production",
        "description": "{Description of what this dimension represents}",
        "joinKeyColumn": "{JoinKeyColumn}",
        "csvFile": "./src/AlwaysOn/configs/StandardDimension/IDEAS{DimensionName}.csv",
        "schedule": {
            "startDate": "2025-11-01T00:00:00Z"
        },
        "pipeline": {
            "startDate": "2025-11-01T00:00:00Z",
            "unmatchedStartDate": "2025-12-01T00:00:00Z"
        },
        "schema": {
            "joinKeyColumn": {
                "name": "{JoinKeyColumn}",
                "type": "string",
                "privacyCategory": "None",
                "columnDescription": "{Description of the join key column}"
            },
            "dimensionColumn": {
                "name": "{DimensionName}",
                "type": "string",
                "privacyCategory": "None",
                "columnDescription": "{Description of the normalized dimension value}"
            },
            "dimensionKeyColumn": {
                "name": "{DimensionName}Key",
                "type": "long",
                "privacyCategory": "None",
                "columnDescription": "The {dimensionName} key."
            }
        },
        "enableMonitor": true,
        "unmatchedMonitor": {
            "rawDimensionCols": [
                {
                    "name": "{DimensionName}",
                    "isFinalSchema": true,
                    "rawDimensionColName": "Raw{DimensionName}",
                    "sourceColumns": [
                        {
                            "name": "Raw{DimensionName}",
                            "type": "string",
                            "privacyCategory": "None",
                            "columnDescription": "Raw {dimensionName} value before normalization."
                        }
                    ]
                }
            ]
        }
    }
}
```

## Template Variables

| Variable | Description | Example |
|----------|-------------|---------|
| `{DimensionName}` | PascalCase dimension name | `InputMethod` |
| `{dimensionName}` | camelCase dimension name | `inputMethod` |
| `{JoinKeyColumn}` | The column used to join with pipeline data | `ChatMode` |
| `{Description of...}` | Various descriptions for columns | See examples below |

## Key Fields Explained

| Field | Description |
|-------|-------------|
| `templateName` | Always `StandardDimension_V2` |
| `dataBoundaries` | Data regions: `["ROW", "EUDB"]` |
| `schedule.startDate` | When pipeline starts in production (ask user!) |
| `pipeline.unmatchedStartDate` | Start date for unmatched value monitoring |
| `enableMonitor` | Enable monitoring for unmatched values |

## Generated Files

After running `yarn always-on:single` with this MetaConfig, the following files are auto-generated:

1. **TypeScript**: `IDEAS{DimensionName}.ts` - Contains Schema classes and ScopeConnectors
2. **Expose Views**: `DimMap_{DimensionName}_Int_V1.ts`, `IDEAS{DimensionName}_Int_V1.ts`
3. **ROW Views**: `ROW/IDEAS{DimensionName}_Int_v1.view`, `ROW/DimMap_{DimensionName}_Int_v1.view`
4. **EUDB Views**: `EUDB/IDEAS{DimensionName}_Int_v1.view`, `EUDB/DimMap_{DimensionName}_Int_v1.view`

## Reference

See existing MetaConfig files for more examples:
- `sources/dev/NitroUMDP/src/AlwaysOn/configs/StandardDimension/IDEASInputMethod_MetaConfig.json`
- `sources/dev/NitroUMDP/src/AlwaysOn/configs/StandardDimension/IDEASDeploymentRing_MetaConfig.json`
