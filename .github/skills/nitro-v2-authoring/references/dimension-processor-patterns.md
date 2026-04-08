# Dimension Processor Patterns

Patterns for using dimension processors including DimensionAllUpV2Processor and AppHierarchyProcessor.

---

## DimensionAllUpV2Processor Pattern

Expand dimension combinations using the `DimensionAllUpV2Processor`:

```typescript
const allupProcessorDimensions: string[] = [
    "AppPlatformKey",
    "ClientOSKey",
    "HostApplicationKey",
    "DeviceTypeKey",
    "FeatureEntryPointKey",
    ...(entity === "Product" ? ["AudienceKey", "CustomerSegmentGroupKey", "IsMSFTTenantKey"] : []),
];

// In SCOPE code:
const scopeCode = `
// Separate by license type, then process each with DimensionAllUp
DataWithLicense =
    SELECT *.Except(LicenseModelKey)
    FROM InputData
    WHERE LicenseModelKey == Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey("M365 Copilot License");

[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=2000, REQUIRED=true)]
DataWithLicense =
    PROCESS DataWithLicense
    USING Internal.IDEAs.UdmPoCDimensionProcessor.DimensionAllUpV2Processor("${allupProcessorDimensions.join(",")}");

DataWithoutLicense =
    SELECT *.Except(LicenseModelKey) 
    FROM InputData
    WHERE LicenseModelKey == Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey("M365 License (no Copilot)");

[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=2000, REQUIRED=true)]
DataWithoutLicense =
    PROCESS DataWithoutLicense
    USING Internal.IDEAs.UdmPoCDimensionProcessor.DimensionAllUpV2Processor("${allupProcessorDimensions.join(",")}");

// Union back with license key
FinalData =
    SELECT *, Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey("AllUp") AS LicenseModelKey
    FROM DataAllUp
    UNION ALL BY NAME
    SELECT *, Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey("M365 Copilot License") AS LicenseModelKey
    FROM DataWithLicense;
`;
```

### PARTITION Configuration

| Option | Description | Example |
|--------|-------------|---------|
| `PARTITIONFUNCTION` | Partitioning strategy | `ROUNDROBIN` |
| `PARTITIONCOUNT` | Number of partitions | `2000` for large datasets |
| `REQUIRED` | Whether partitioning is mandatory | `true` |

---

## AppHierarchy Processor Pattern

Use AppHierarchyProcessor to apply application hierarchy rules:

```typescript
const reportingApplication = appFilter === "CC"
    ? "Copilot Chat"
    : appFilter === "CCA"
        ? "Copilot Chat in WXPOnO,Copilot Chat in WXP,Copilot Chat in WXPOn"
        : "Copilot Chat in M365 Copilot App + CCM,Copilot Chat in Edge Sidebar";

const scopeCode = `
// Remove dimension keys before processing
DataWithoutKeys =
    SELECT *.Except(ProductKey, AppPlatformKey, ClientOSKey, DeviceTypeKey)
    FROM InputData;

// Apply AppHierarchy processor
[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=1000, REQUIRED=true)]
ProcessedData =
    PROCESS DataWithoutKeys
    PRODUCE *
    USING Internal.IDEAs.Metrics.AppHierarchy.Processor.AppHierarchyProcessor(
        "MyAppHierarchyRule.json", 
        "${reportingApplication}", 
        "Persisted", 
        "false"
    );

// Convert string values back to dimension keys
DataWithKeys =
    SELECT
        *.Except(Application, AppPlatform, OS, DeviceType),
        Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey(Application) AS ProductKey,
        Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey(AppPlatform) AS AppPlatformKey,
        Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey(OS) AS ClientOSKey,
        Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey(DeviceType) AS DeviceTypeKey
    FROM ProcessedData;
`;
```

### AppHierarchyProcessor Parameters

| Parameter | Description | Example |
|-----------|-------------|---------|
| `ruleFile` | JSON file with hierarchy rules | `"MyAppHierarchyRule.json"` |
| `reportingApplication` | Comma-separated app names to include | `"Copilot Chat"` |
| `mode` | Processing mode | `"Persisted"` |
| `includeAllUp` | Whether to include AllUp rows | `"false"` |

---

## GetDimensionLongKey Utility

Convert dimension string values to long keys:

```sql
-- Convert string to dimension key
Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey("M365 Copilot License")

-- Use in WHERE clause
WHERE LicenseModelKey == Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey("M365 Copilot License")

-- Use in SELECT clause
SELECT
    *,
    Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionLongKey("AllUp") AS LicenseModelKey
FROM Data
```

---

## Multi-Outcome Processing with DimensionAllUp

Process multiple outcomes (UserActive + FeatureAction) in single activity with DimensionAllUp:

```typescript
const scopeCode = `
// Process UserActive outcome
[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=2000, REQUIRED=true)]
UserActiveAllUp =
    PROCESS UserActiveData
    USING Internal.IDEAs.UdmPoCDimensionProcessor.DimensionAllUpV2Processor("${userActiveDimensions.join(",")}");

// Process FeatureAction outcome with different dimensions
[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=2000, REQUIRED=true)]
FeatureActionAllUp =
    PROCESS FeatureActionData
    USING Internal.IDEAs.UdmPoCDimensionProcessor.DimensionAllUpV2Processor("${featureActionDimensions.join(",")}");

// Combine outcomes using UNION ALL BY NAME (pads missing columns)
CombinedData =
    SELECT * FROM UserActiveAllUp
    UNION ALL BY NAME
    SELECT * FROM FeatureActionAllUp;
`;
```

---

## Conditional Outcome Filtering

Filter outcomes based on boolean flags before processing:

```typescript
const scopeCode = `
// Filter based on outcome conditions
ActiveUsers =
    SELECT *
    FROM InputData
    WHERE IsActive == true;

SeenUsers =
    SELECT *
    FROM InputData
    WHERE IsSeen == true;

ClickedUsers =
    SELECT *
    FROM InputData
    WHERE IsClicked == true;

// Process each filtered set with DimensionAllUp
[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=2000, REQUIRED=true)]
ActiveUsersAllUp =
    PROCESS ActiveUsers
    USING Internal.IDEAs.UdmPoCDimensionProcessor.DimensionAllUpV2Processor("${dimensions.join(",")}");
`;
```

---

## DLL References for Processors

Configure ScopeActivity with required DLL references:

```typescript
super({
    name: "MyProcessor_Activity",
    references: [
        { library: "Internal.IDEAs.UdmPoCDimensionProcessor.dll" },
        { library: "Internal.IDEAs.Metrics.AppHierarchyMerged.dll" },
        { library: "Microsoft.IDEAs.CoreData.Dimensions.dll" },
    ],
    resources: [`path/to/MyAppHierarchyRule.json`],
});
```

### Common DLL References

| DLL | Purpose |
|-----|---------|
| `Internal.IDEAs.UdmPoCDimensionProcessor.dll` | DimensionAllUpV2Processor |
| `Internal.IDEAs.Metrics.AppHierarchyMerged.dll` | AppHierarchyProcessor |
| `Microsoft.IDEAs.CoreData.Dimensions.dll` | GetDimensionLongKey utility |
| `IDEAs.Internal.UsageOutcomeUtils.dll` | Usage outcome utilities |
