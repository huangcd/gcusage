# Outcome Pipeline Templates (TypeScript)

**File location:** `src/AlwaysOn/configs/Outcome/{ProductName}/{DatasetName}_{Audience}_Outcome.ts`

**IMPORTANT: Pure TypeScript only.** Do NOT generate JSON MetaConfig files (`*_MetaConfig.json`) with thin `.ts` wrappers. Some existing Outcome folders use that legacy pattern, but this skill must always generate a single `.ts` file with the full `OutcomeParameterConfig` inline. The JSON MetaConfig pattern is not recognized by `yarn always-on:single`.

---

## TypeScript Structure

```typescript
import * as path from "path";
import { context } from "@alwaysOn/index";
import { dateTime } from "@nitro/nitro";
import { OutcomeBuilder } from "@labs/alwayson";
import { StaticDimension, OutcomeParameterConfig } from "@labs/alwayson/lib/src/PipelineBuilders/Outcome/models/properties";


// ============================================================================
// Input Dimensions (from upstream AU pipeline)
// ============================================================================
const AU_INPUT_DIMENSIONS: StaticDimension[] = [
    { name: "ProductKey", type: "long", privacyCategory: "None", description: "Application name key", isUDMDim: true },
    { name: "FeatureKey", type: "long", privacyCategory: "None", description: "Feature name key", isUDMDim: true },
    { name: "AppPlatformKey", type: "long", privacyCategory: "None", description: "Platform key", isUDMDim: true },
    // ... add more dimensions from your AU output
];

// ============================================================================
// Input Dimensions (from upstream CA pipeline)
// ONLY include this block if Feature Action Outcomes exist.
// CA dimensions must come from the SEPARATE CA interface (NOT from AU).
// If no Feature Action Outcomes, delete this block entirely.
// ============================================================================
// const CA_INPUT_DIMENSIONS: StaticDimension[] = [
//     { name: "ProductKey", type: "long", privacyCategory: "None", description: "Application name key", isUDMDim: true },
//     // ... add dimensions from your SEPARATE CA output (ask user)
// ];

// ============================================================================
// Outcome Configuration
// ============================================================================
const outcomeConfig: OutcomeParameterConfig = {
    name: "{DatasetName}",
    enabled: true,
    dataBoundaries: ["ROW", "EUDB"],  // IMPORTANT: Consumer MUST be ["ROW"] only -- Outcome pipelines for Consumer only exist in ROW.
    filePath: __filename,
    
    datasetName: "{DatasetName}",
    version: 1,
    audience: "{Commercial|Consumer|Neutral}",
    
    entity: {
        type: "{User|Agent|Device}",
        idColumnName: "{UserId|AgentId|DeviceId}",
    },
    
    pipelineSettings: {
        pipelineStartDate: "{PipelineStartDate}",
        enabled: true,
        delay: "{AU_DELAY}",  // Use same delay as upstream AU pipeline
        tokenAllocation: 100,
        maxConcurrency: 5,
        jobPriority: 91,
        monitoringEnabled: false,
        monitorStartDate: "2099-12-01T00:00:00Z",
    },
    
    references: [
        "Internal.IDEAs.UsageOutcome.dll",
        "System.Data.HashFunction.MurmurHash.dll",
        "System.Data.HashFunction.Interfaces.dll",
        "System.Data.HashFunction.Core.dll",
        "Microsoft.IDEAs.CoreData.Dimensions.dll",
        "Internal.IDEAs.Metrics.AppHierarchyMerged.dll",
        "Internal.IDEAs.UdmPoCDimensionProcessor.dll",
        "IDEAs.Internal.UsageOutcomeUtils.dll",
        "Internal.OSSInfra.IDEAs.L1.Resolver.dll"
    ],
    
    fastViewConfig: {
        lookbackDays: 4,
        delay: "0.00:00:00"
    },
    
    // AU Input (required)
    inputDataInterface: {
        isStandardInterface: false,
        name: "Usr_Com_AU_{DatasetName}_Int",
        dataFactoryLinkedService: // required when the input from different Workspace
        version: 1,
        staticDimensions: AU_INPUT_DIMENSIONS,
        customizedMeasures: []
    },
    
    // CA Input — ONLY include this block if Feature Action Outcomes exist.
    // If no Feature Action Outcomes, delete this entire CAInputDataInterface block.
    // The CA interface must be SEPARATE from AU — ask user to provide it.
    // CAInputDataInterface: {
    //     isStandardInterface: false,
    //     name: "Usr_Com_CA_{DatasetName}_Int",  // separate CA interface from user
    //     dataFactoryLinkedService: // required when the input from different Workspace
    //     version: 1,
    //     staticDimensions: CA_INPUT_DIMENSIONS,  // from separate CA schema (NOT AU)
    //     customizedMeasures: []
    // },
    
    // Derived UDM Dimensions (Optional)
    // If needed, copy the COMMERCIAL or CONSUMER block from the
    // "Derived UDM Dimensions Reference" section below.
    derivedUDMDimensions: [],
    derivedNonUDMDimensions: [],
    
    // ========================================================================
    // Active Outcomes
    // SLA = "2.00:00:00" + delay (e.g., delay=0.20:00:00 → sla="2.20:00:00")
    // ========================================================================
    activeOutcomes: {
        sla: "{2.00:00:00 + delay}",  // Calculate: base 2 hours + delay
        outcomeList: [
        ],
    },
    
    // ========================================================================
    // Lifecycle Outcomes (New/Returning/Churned)
    // Format: { rollingDays, details: [{ name, id }] }
    // SLA = "2.00:00:00" + delay (e.g., delay=0.20:00:00 → sla="2.20:00:00")
    // ========================================================================
    lifeCycleOutcomes: {
        sla: "{2.00:00:00 + delay}",  // Calculate: base 2 hours + delay
        outcomeList: [
            // Example:
            // { rollingDays: 1, details: [{ name: "EnabledReturningDailyM365Copilot", id: 3209 }] },
            // { rollingDays: 7, details: [{ name: "EnabledReturningInLast7DaysM365Copilot", id: 3210 }] }
        ]
    },
    
    // ========================================================================
    // Feature Action Outcomes (ONLY include if Feature Action Outcomes exist)
    // If no Feature Action Outcomes, delete this entire featureActionOutcomes block
    // AND the CAInputDataInterface block above.
    // Requires CAInputDataInterface with a SEPARATE CA interface.
    // Format: { rollingDays, details: [{ name, id }] }
    // SLA = "3.00:00:00" + delay (e.g., delay=0.20:00:00 → sla="3.20:00:00")
    // ========================================================================
    // featureActionOutcomes: {
    //     sla: "{3.00:00:00 + delay}",  // Calculate: base 3 hours + delay
    //     outcomeList: [
    //         // { rollingDays: 1, details: [{ name: "IsSeenDailyM365Copilot", id: 37 }] },
    //         // { rollingDays: 7, details: [{ name: "IsSeenInLast7DaysM365Copilot", id: 38 }] }
    //     ],
    // },
};

// ============================================================================
// Builder Registration
// ============================================================================
export const {DatasetName}{Audience}OutcomeBuilder = new OutcomeBuilder(outcomeConfig, context).register();

// ============================================================================
// Test Entry Point
// ============================================================================
if (path.resolve(process.argv[1]) === __filename) {
    // Run: cd sources/dev/NitroUMDP && npx tsx src/AlwaysOn/configs/Outcome/{ProductName}/{DatasetName}_Outcome.ts
    {DatasetName}OutcomeBuilder.test(
        dateTime.utc(2026, 1, 15),  // Start date
        dateTime.utc(2026, 1, 16)   // End date (1 day later)
    );
}

export default {DatasetName}{Audience}OutcomeBuilder;

---

## TODO Checklist for Outcome Pipeline

### Basic Configuration
- [ ] `DatasetName`
- [ ] `audience` - `Commercial`, `Consumer`, or `Neutral`
- [ ] `entity.type` - `User`, `Agent`, or `Device`
- [ ] `entity.idColumnName` - `UserId`, `AgentId`, `DeviceId`, etc.
- [ ] `dataBoundaries` - Consumer MUST be `["ROW"]` only (Outcome pipelines for Consumer only exist in ROW). Commercial can use `["ROW", "EUDB"]`.

### Pipeline Settings
- [ ] `PipelineStartDate` - use UTC date minus delay days (same as upstream AU pipeline)
- [ ] `delay` - use the same delay as the upstream AU pipeline

### SLA Configuration
- [ ] `activeOutcomes.sla` = `"2.00:00:00"` + delay
- [ ] `lifeCycleOutcomes.sla` = `"2.00:00:00"` + delay
- [ ] `featureActionOutcomes.sla` = `"3.00:00:00"` + delay

### Input Interfaces
- [ ] `inputDataInterface.name` - AU interface name from upstream (e.g., `Usr_Com_SND_AU_{DatasetName}_Int`)
- [ ] `inputDataInterface.staticDimensions` - all dimensions with correct `isUDMDim` flag
- [ ] If Feature Action Outcomes exist: `CAInputDataInterface` included with a **separate** CA interface (NOT the AU interface)
- [ ] If no Feature Action Outcomes: `CAInputDataInterface` and `featureActionOutcomes` are NOT present in config

### Outcome IDs (MUST be pre-registered with IDEAs team)
- [ ] **Active Outcomes** - IDs for daily, weekly, monthly (28d, 30d), 90d, 180d, MTD
- [ ] **Engagement Outcomes** - `engagementOutcomeId` for 7d and 28d active outcomes
- [ ] **Lifecycle Outcomes** - IDs for each state × each rolling period:
  - States: Returning, New, Resurrected, Lapsed, Churned
  - Rolling periods: 1, 7, 28, 30, 90, 180 days
- [ ] **Feature Action Outcomes** (if needed) - IDs for IsSeen, IsKept, IsRejected × rolling periods

### Dimensions
- [ ] All `*Key` columns have `isUDMDim: true`
- [ ] All dimensions have correct `type` (`long` for keys, `string` for others)
- [ ] All dimensions have `privacyCategory` set (`None`, `EUPI`, `OII`)
- [ ] `derivedUDMDimensions` configured if needed (see [Derived UDM Dimensions Reference](#derived-udm-dimensions-reference) section)
- [ ] `derivedNonUDMDimensions` configured if needed

---

## Derived UDM Dimensions Reference

Copy the appropriate block into `derivedUDMDimensions: [...]` based on audience.

### Commercial (requires OMSTenantId)

Dimensions: **M365CopilotEnabledKey**, **ExperienceTypeKey**, **LicenseModelKey**, **ValuableCopilotInteractionKey**

```typescript
derivedUDMDimensions: [
    {
        name: "M365CopilotEnabledKey",
        type: "int",
        privacyCategory: "None",
        description: "Indicate if the user has M365Copilot license",
        isMappingFileBased: true,
        sourceView: {
            name: "M365CopilotEnabled_Intf",
            version: 1,
            dataFactoryLinkedService: "PLSUsageFull1",
            columns: ["Date", "OMSTenantId", "UserId", "M365CopilotEnabled"]
        },
        joinKeys: [
            { baseColumnName: "UserId", sourceViewColumnName: "UserId" },
            { baseColumnName: "Date", sourceViewColumnName: "Date" },
            { baseColumnName: "OMSTenantId", sourceViewColumnName: "OMSTenantId" }
        ],
        logicAfterJoin: "Microsoft.IDEAs.CoreData.Dimensions.Utils.GetDimensionIntKey(M365CopilotEnabled ?? false) AS M365CopilotEnabledKey"
    },
    {
        name: "ExperienceTypeKey",
        type: "long",
        privacyCategory: "None",
        description: "The numeric key of Experience Type",
        isMappingFileBased: false,
        dependentUDMDimViews: [
            {
                name: "IDEASProduct_v1",
                baseKeyColumn: "ProductKey",
                dimKeyColumn: "ProductPrimaryKey",
                dimAttributescolumns: [{ name: "ProductName" }]
            },
            {
                name: "IDEASFeature_v1",
                baseKeyColumn: "FeatureKey",
                dimKeyColumn: "FeatureKey",
                dimAttributescolumns: [{ name: "FeatureName" }]
            }
        ],
        mappingFunction: "IDEAs.Internal.UsageOutcomeUtils.CopilotUtils.GetExperienceTypeKey(ProductName, FeatureName)"
    },
    {
        name: "LicenseModelKey",
        type: "long",
        privacyCategory: "None",
        description: "The numeric key of License Model",
        isMappingFileBased: false,
        mappingFunction: "IDEAs.Internal.UsageOutcomeUtils.CopilotUtils.GetLicenseModelKey(M365CopilotEnabledKey)"
    },
    // CONDITIONAL: If AU/CA does NOT have FeatureEntryPointKey:
    //   - Remove IDEASFeatureEntryPoint_v1 from dependentUDMDimViews
    //   - Change mappingFunction to: GetVCIKey(ProductName, FeatureName)
    {
        name: "ValuableCopilotInteractionKey",
        type: "long",
        privacyCategory: "None",
        description: "The numeric key of Valuable Copilot Interaction",
        isMappingFileBased: false,
        dependentUDMDimViews: [
            {
                name: "IDEASProduct_v1",
                baseKeyColumn: "ProductKey",
                dimKeyColumn: "ProductPrimaryKey",
                dimAttributescolumns: [{ name: "ProductName" }]
            },
            {
                name: "IDEASFeature_v1",
                baseKeyColumn: "FeatureKey",
                dimKeyColumn: "FeatureKey",
                dimAttributescolumns: [{ name: "FeatureName" }]
            },
            // REMOVE this block if AU/CA does NOT have FeatureEntryPointKey
            {
                name: "IDEASFeatureEntryPoint_v1",
                baseKeyColumn: "FeatureEntryPointKey",
                dimKeyColumn: "FeatureEntryPointKey",
                dimAttributescolumns: [{ name: "FeatureEntryPoint" }]
            }
        ],
        // If no FeatureEntryPointKey: use "GetVCIKey(ProductName, FeatureName)"
        mappingFunction: "IDEAs.Internal.UsageOutcomeUtils.CopilotUtils.GetVCIKey(ProductName, FeatureName, FeatureEntryPoint)"
    }
],
```

### Consumer (no OMSTenantId — joins on UserId only)

Dimensions: **LicenseModelKey**, **ConsumerSubsProductSkuKey**, **ExperienceTypeKey**, **ValuableCopilotInteractionKey**

```typescript
derivedUDMDimensions: [
    {
        name: "LicenseModelKey",
        type: "long",
        privacyCategory: "None",
        description: "The numeric key of License Model",
        isMappingFileBased: true,
        sourceView: {
            name: "CopilotPaidLicenseModel2_Int",
            version: 1,
            dataFactoryLinkedService: "NitroUMDP",
            columns: ["UserId", "LicenseModel2Key"]
        },
        joinKeys: [
            { baseColumnName: "UserId", sourceViewColumnName: "UserId" }
        ],
        logicAfterJoin: "LicenseModel2Key ?? 5975276713273882897 AS LicenseModelKey"
    },
    {
        name: "ConsumerSubsProductSkuKey",
        type: "long",
        privacyCategory: "None",
        description: "The numeric key of Consumer Subs Product Sku",
        isMappingFileBased: true,
        sourceView: {
            name: "CopilotPaidConsumerSubsProductSku2_Int",
            version: 1,
            dataFactoryLinkedService: "NitroUMDP",
            columns: ["UserId", "ConsumerSubsProductSku2Key"]
        },
        joinKeys: [
            { baseColumnName: "UserId", sourceViewColumnName: "UserId" }
        ],
        logicAfterJoin: "ConsumerSubsProductSku2Key ?? 5975276713273882897 AS ConsumerSubsProductSkuKey"
    },
    {
        name: "ExperienceTypeKey",
        type: "long",
        privacyCategory: "None",
        description: "The numeric key of Experience Type",
        isMappingFileBased: false,
        dependentUDMDimViews: [
            {
                name: "IDEASProduct_v1",
                baseKeyColumn: "ProductKey",
                dimKeyColumn: "ProductPrimaryKey",
                dimAttributescolumns: [{ name: "ProductName" }]
            },
            {
                name: "IDEASFeature_v1",
                baseKeyColumn: "FeatureKey",
                dimKeyColumn: "FeatureKey",
                dimAttributescolumns: [{ name: "FeatureName" }]
            }
        ],
        mappingFunction: "IDEAs.Internal.UsageOutcomeUtils.CopilotUtils.GetExperienceTypeKey(ProductName, FeatureName)"
    },
    // CONDITIONAL: If AU/CA does NOT have FeatureEntryPointKey:
    //   - Remove IDEASFeatureEntryPoint_v1 from dependentUDMDimViews
    //   - Change mappingFunction to: GetVCIKey(ProductName, FeatureName)
    {
        name: "ValuableCopilotInteractionKey",
        type: "long",
        privacyCategory: "None",
        description: "The numeric key of Valuable Copilot Interaction",
        isMappingFileBased: false,
        dependentUDMDimViews: [
            {
                name: "IDEASProduct_v1",
                baseKeyColumn: "ProductKey",
                dimKeyColumn: "ProductPrimaryKey",
                dimAttributescolumns: [{ name: "ProductName" }]
            },
            {
                name: "IDEASFeature_v1",
                baseKeyColumn: "FeatureKey",
                dimKeyColumn: "FeatureKey",
                dimAttributescolumns: [{ name: "FeatureName" }]
            },
            // REMOVE this block if AU/CA does NOT have FeatureEntryPointKey
            {
                name: "IDEASFeatureEntryPoint_v1",
                baseKeyColumn: "FeatureEntryPointKey",
                dimKeyColumn: "FeatureEntryPointKey",
                dimAttributescolumns: [{ name: "FeatureEntryPoint" }]
            }
        ],
        // If no FeatureEntryPointKey: use "GetVCIKey(ProductName, FeatureName)"
        mappingFunction: "IDEAs.Internal.UsageOutcomeUtils.CopilotUtils.GetVCIKey(ProductName, FeatureName, FeatureEntryPoint)"
    }
],
```