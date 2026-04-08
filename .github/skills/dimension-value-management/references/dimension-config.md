# Dimension Configuration Reference

> **Source of truth for ClickHouse column names:**
> `sources/dev/NitroUMDP/ROW/Transform_AlertExport_{DimensionName}.script`

## Legacy Dimensions (DimMapping CSV)

These use `DimMapping_{Name}.csv` tab-separated files.
**Path:** `sources/dev/NitroUMDP/src/AlwaysOn/PipelineBuilders/Dimension/MappingFiles/`
**PLSCoreData base:** `sources/dev/PLSCoreDimensions/Dimensions/`

| Dimension | Raw Columns (mapping_schema) | Hash Type | CSV Columns (tab-separated) | PLSCoreData Resource Path | ClickHouse Table |
|-----------|------------------------------|-----------|----------------------------|---------------------------|------------------|
| FeatureActionType | `FeatureActionType` | Single | `HashKey, FeatureActionType, FeatureActionKey, _Debug_Standard_FeatureActionType` | `FeatureActionType/IDEASFeatureActionTypeList.csv` | `snd_alert_featureactiontype` |
| FeatureEntryPoint | `FeatureEntryPoint` | Single | `HashKey, FeatureEntryPoint, FeatureEntryPointKey, _Debug_Standard_FeatureEntryPoint` | `FeatureEntryPoint/IDEASFeatureEntryPointList.csv` | `snd_alert_featureentrypoint` |
| UserSelectedModel | `UserSelectedModel` | Single | `HashKey, UserSelectedModel, UserSelectedModelKey, _Debug_Standard_UserSelectedModel` | `UserSelectedModel/IDEASUserSelectedModelList.csv` | `snd_alert_userselectedmodel` |
| ApplicationSurface | `ApplicationSurface` | Single | `HashKey, ApplicationSurface, ApplicationSurfaceKey, _Debug_Standard_ApplicationSurface` | `ApplicationSurface/IDEASApplicationSurfaceList.csv` | `snd_alert_applicationsurface` |
| PromptInvocation | `PromptInvocation` | Single | `HashKey, PromptInvocation, PromptInvocationKey, _Debug_Standard_PromptInvocation` | `PromptInvocation/IDEASPromptInvocationList.csv` | `snd_alert_promptinvocation` |
| CopilotEntryPoint | `CopilotEntryPoint` | Single | `HashKey, CopilotEntryPoint, CopilotEntryPointKey, _Debug_Standard_CopilotEntryPoint` | `CopilotEntryPoint/IDEASCopilotEntryPointList.csv` | `snd_alert_copilotentrypoint` |
| Product | `Application` | Single | `HashKey, Application, ProductPrimaryKey, _Debug_Standard_ProductName` | `DBCoreDataNeutral/Product/IDEASProductProfile/Resources/ProductList.tsv` (in PLSCoreData root, not PLSCoreDimensions) | `snd_alert_product` |
| Language | `App_UiLanguage` | Single | `HashKey, App_UiLanguage, LanguageKey, _Debug_Standard_BCP47Code, _Debug_Standard_Language` | `Language/Resource/IDEASLanguageMap.csv` | `snd_alert_language` |
| AppPlatform | `App_Platform, OS_Name, Device_Type` | Multi | `HashKey, App_Platform, OS_Name, Device_Type, AppPlatformKey, _Debug_Standard_AppPlatform` | `AppPlatform/IDEASAppPlatformList.csv` | `snd_alert_appplatform` |
| ClientOS | `App_Platform, OS_Name, Device_Type` | Multi | `HashKey, App_Platform, OS_Name, Device_Type, OSKey, _Debug_Standard_OS` | `ClientOS/Resource/IDEASClientOS.tsv` | `snd_alert_clientos` |
| DeviceType | `App_Platform, OS_Name, Device_Type` | Multi | `HashKey, App_Platform, OS_Name, Device_Type, DeviceTypeKey, _Debug_Standard_DeviceType` | `DeviceType/IDEASDeviceTypeList.csv` | `snd_alert_devicetype` |
| Feature | `Application, FeatureName` | Multi | `HashKey, Application, FeatureName, FeatureKey, _Debug_Standard_Feature` | `Feature/Resource/IDEASFeature.tsv` | `snd_alert_feature` |

### Hash Computation Rules

- **Single-column:** `mcp_alwayson-mcp_get_dimension_long_key` with `values: ["{raw_value}"]`
- **Multi-column:** `mcp_alwayson-mcp_get_dimension_long_key` with `values: ["{col1}", "{col2}", ...]`, `multiColumn: true` — values are concatenated with `|` then hashed
- **Dimension key:** Hash of the standard value: `values: ["{standard_value}"]`
- `"Unknown"`, null, empty → always returns `-1`

### Note on shared mapping schemas

AppPlatform, ClientOS, and DeviceType all share the same 3-column mapping schema (`App_Platform, OS_Name, Device_Type`). The same raw row hash applies to all three, but each maps to a different standard dimension and key.

---

## Standard Dimensions (StandardDimension CSV)

These use `IDEAS{Name}.csv` tab-separated files.
**Path:** `sources/dev/NitroUMDP/src/AlwaysOn/configs/StandardDimension/`
No PLSCoreData dependency — resource is self-contained in NitroUMDP.

| Dimension | CSV File | CSV Columns (tab-separated) | ClickHouse Table |
|-----------|----------|-----------------------------|------------------|
| CopilotSurface | `IDEASCopilotSurface.csv` | `RawCopilotSurface, CopilotSurface, CopilotSurfaceKey` | `snd_alert_copilotsurface` |
| ClientAppReleaseChannel | `IDEASClientAppReleaseChannel.csv` | `ReleaseChannelOrigin, ClientAppReleaseChannel, ClientAppReleaseChannelKey` | `snd_alert_clientappreleasechannel` |
| DeploymentRing | `IDEASDeploymentRing.csv` | `DeploymentRingOrigin, DeploymentRing, DeploymentRingKey` | `snd_alert_deploymentring` |
| ProductName | `IDEASProductName.csv` | `RawProductName, ProductName, ProductNameKey` | `snd_alert_productname` |
| ProductCategory | `IDEASProductCategory.csv` | `RawProductCategory, StandardizedProductCategory, ProductCategoryKey` | `snd_alert_productcategory` |
| InputMethod | `IDEASInputMethod.csv` | `ChatMode, InputMethod, InputMethodKey` | `snd_alert_inputmethod` |
| UserLicenseType | `IDEASUserLicenseType.csv` | `RawUserLicenseType, UserLicenseType, UserLicenseTypeKey` | `snd_alert_userlicensetype` |

### Standard Dimension Key Computation

- Key = `mcp_alwayson-mcp_get_dimension_long_key` with `values: ["{standard_value}"]`
- If standard value is "Unknown" or empty → key = `-1`
- Row format: `{raw_value}\t{standard_value}\t{key}`

---

## ClickHouse Query Reference

> **CSV column names differ from ClickHouse column names** for some dimensions.
> Always use the **ClickHouse columns** below when querying. If unsure, check:
> `sources/dev/NitroUMDP/ROW/Transform_AlertExport_{DimensionName}.script`

### Query Template

```sql
SELECT {columns_from_table_below}, SUM(ActionCount) AS TotalActions, SUM(DistinctUserCount) AS TotalUsers
FROM OFD.NitroUMDP_1_snd_alert_{dimension_lowercase}
WHERE ProcessDate = (SELECT MAX(ProcessDate) FROM OFD.NitroUMDP_1_snd_alert_{dimension_lowercase})
  AND {primary_column} != '__DUMMY__'
  AND {primary_column} != ''
GROUP BY {columns_from_table_below}
ORDER BY TotalActions DESC
LIMIT 50
```

> **IMPORTANT query rules:**
> 1. **Latest date only**: Use `ProcessDate = (SELECT MAX(ProcessDate) ...)` — NOT `ProcessDate >= '{alert_date}'`
> 2. **Exclude `__DUMMY__`**: Always filter out `__DUMMY__` placeholder rows (filter on the first/primary column)
> 3. **Exclude empty values**: Always filter out rows where the primary column is empty (`''`) — these are noise rows (typically 0 ActionCount/UserCount) that are already mapped to Unknown or irrelevant
> 4. These rules ensure you see only **real, actionable** unmatched values

### ClickHouse Query Columns per Dimension

| Dimension | SELECT / GROUP BY columns |
|-----------|--------------------------|
| FeatureActionType | `FeatureActionType` |
| FeatureEntryPoint | `FeatureEntryPoint` |
| UserSelectedModel | `UserSelectedModel` |
| Product | `Application` |
| Language | `LanguageTag` |
| Feature | `Application, FeatureName` |
| AppPlatform | `App_Platform, EnrichedOS_Name, Device_Type` |
| ClientOS | `App_Platform, EnrichedOS_Name, Device_Type` |
| DeviceType | `App_Platform, EnrichedOS_Name, Device_Type` |
| DeploymentRing | `RawDeploymentRing` |
| CopilotSurface | `RawCopilotSurface` |
| ClientAppReleaseChannel | `RawClientAppReleaseChannel` |
| ProductName | `RawProductName` |
| ProductCategory | `RawProductCategory` |
| InputMethod | `RawInputMethod` |
| UserLicenseType | `RawUserLicenseType` |

## PLSCoreData Repo

- URL: `https://o365exchange.visualstudio.com/O365%20Core/_git/PLSCoreData`
- Only needed for Legacy dimensions when adding NEW standard values to the resource file
- PR flow same as NitroUMDP (create branch → commit → PR)
