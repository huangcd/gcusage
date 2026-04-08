# Analyze Requirements - Detailed Reference

This document contains the detailed steps for analyzing test requirements in the nitro-test skill.

## Overview

Follow these steps **in order** to identify what entities need to be tested:

1. [Step A: Get User's Target Entity](#step-a-get-users-target-entity)
2. [Step B: Find Entity ID from Exposed Views](#step-b-find-entity-id-from-exposed-views)
3. [Step C: Check Upstream Dependencies Against PR Changes](#step-c-check-upstream-dependencies-against-pr-changes)
4. [Step D: Construct Final Test Plan](#step-d-construct-final-test-plan)

---

## Step A: Get User's Target Entity

1. **Ask user** what they want to test (if not already specified)
2. **Locate the source file** for the entity:
   - Search in `src/AlwaysOn/configs/` for builders/metaconfigs
   - Search in `src/AlwaysOn/exposeViews/` for expose views
   - Use `file_search` or `grep_search` to find the file

Example: User says "test BizChat CAAU" or ""test BizChat CA" → Find `src/AlwaysOn/configs/BizChat/CAAU/BizChatCopilotFast_Com_CAAU.ts`

---

## Step B: Find Entity ID from Exposed Views

To query upstream dependencies, you need the **entity ID** of the target entity. Follow these steps:

1. **Identify the builder/config file** (entrance) for the changed entity
   - Example: `BizChat_AV.ts` is the builder for BizChat AV
   - Example: `IDEASDeploymentRing.ts` is the builder for IDEASDeploymentRing dimension

2. **Scan `src/AlwaysOn/exposeViews/` folder** to find views generated from the builder:
   ```powershell
   # Search for expose views that import from the builder
   grep_search { query: "from.*BizChat_AV", includePattern: "src/AlwaysOn/exposeViews/**" }
   ```
   
   Expose views import the builder and export the actual dataInterface entities:
   ```typescript
   // Example: Usr_Com_SND_AU_BizChatCopilotHourly_Int_V1.ts
   import builder from "../configs/BizChat/AV/BizChat_AV";
   export const Usr_Com_SND_AU_BizChatCopilotHourly_Int = builder.getView(...);
   ```

3. **Derive entity ID** from the expose view filename:
   - Expose view file: `Usr_Com_SND_AU_BizChatCopilotHourly_Int_V1.ts`
   - Entity ID format: `{Workspace}/{Partition}/dataInterfaces/{ViewName}/v1`
   - Example: `NitroUMDP/ROW/dataInterfaces/Usr_Com_SND_AU_BizChatCopilotHourly_Int/v1`

### Entity ID Format

```
{Workspace}/{Partition}/{AssetType}/{AssetName}/v1
```

| Component | Description | Examples |
|-----------|-------------|----------|
| `{Workspace}` | Workspace name | `NitroUMDP`, `NitroUMDPProductUsage` |
| `{Partition}` | Data partition | `ROW`, `EUDB` |
| `{AssetType}` | Asset type | `dataInterfaces`, `activities`, `datasets`, `pipelines` |
| `{AssetName}` | Entity name (without `_V1` suffix) | `Usr_Com_SND_AU_BizChatCopilotHourly_Int` |

---

## Step C: Check Upstream Dependencies Against PR Changes

**CRITICAL**: Check if any upstream dependencies of the target entity are also changed in this PR.

### Change Type Reference

When analyzing changed files, pay attention to the change type:

| Type | Meaning | Action |
|------|---------|--------|
| `A` | Added | New files to test |
| `M` | Modified | Changed files to test |
| `D` | Deleted | **Skip** - no need to test deleted code |

> **Deprecated/Removed Components** (do NOT test):
> - `*_SND_Config.json` - SND config files are deprecated and removed from the codebase

### Process

1. **Get PR changed files** using PR diff script (see Quick Reference in main SKILL.md)

2. **Get all upstreams** of the target entity using the entity ID from Step B:
```json
mcp_alwayson-mcp_traverse_entity({
    "entityId": "NitroUMDP/ROW/dataInterfaces/{ViewName}/v1",
    "direction": "upstream"
})
```

Example: For BizChat AV, use the entity ID found in Step B:
```json
mcp_alwayson-mcp_traverse_entity({
    "entityId": "NitroUMDP/ROW/dataInterfaces/Usr_Com_SND_AU_BizChatCopilotHourly_Int/v1",
    "direction": "upstream",
    "nameFilter": "DeploymentRing",  // Filter by name
    "allowedEntityTypes": ["ActivityVertex", "DataInterfaceVertex"] // Filter by entity types if needed
})
```

3. **Cross-reference** upstreams with PR changed files to find overlaps:
   - Extract asset names from upstream entityIds (e.g., `DimMap_DeploymentRing_Int` from `NitroUMDP/ROW/dataInterfaces/DimMap_DeploymentRing_Int/v1`)
   - Find the **source file** for each upstream asset:
     - Use `mcp_alwayson-mcp_get_entity_source_file` to get the TypeScript config file
     - Or search in `src/AlwaysOn/configs/` for builders/metaconfigs containing the asset name
     - Common patterns: `{DimensionName}.ts` in `StandardDimension/`, `*_CAAU.ts` in `CAAU/`, `*_MetaConfig.json`
   - Match these source files against PR changed files

4. **Warn user** if upstreams are also changed:

> ⚠️ **WARNING**: The following upstream dependencies of `{EntityName}` are also changed in this PR:
> 
> | Upstream Entity | Changed File |
> |-----------------|--------------|
> | `DimMap_InputMethod_Int` | `StandardDimension/IDEASInputMethod.ts` |
> | `DimMap_DeploymentRing_Int` | `StandardDimension/IDEASDeploymentRing.ts` |
>
> **Recommendation**: Include these upstream changes in your test plan to ensure the full pipeline is validated.

This prevents users from accidentally testing only the downstream entity while missing critical upstream changes that could affect the pipeline behavior.

---

## Step D: Construct Final Test Plan

### Critical Rules

1. **Include entities in E2E test if:**
   - The entity's source file is directly changed in the PR, OR
   - The entity is an upstream dependency of a changed entity AND is also changed in PR, OR
   - The user explicitly requested to test it

2. **Upstream dependency rule (general):**
   - If the target entity has upstream dependencies that are also changed in the PR, include those upstream entities in the test
   - This applies to all entity types (dimensions, data acquisition, action views, etc.)

3. **Standard dimensions are NOT products:**
   - ❌ DO NOT automatically include all downstream entities when only a dimension changes
   - ✅ When a dimension changes, ask user which downstream entity they want to test
   - ✅ Include the changed dimension + user-specified downstream entity

### Entity Selection Summary

From the analysis above, identify entities to test:

1. **Directly changed entities** - Source files modified in PR (change type `A` or `M`)
2. **Changed upstream dependencies** - Upstreams of target entity that are also changed in PR
3. **User-specified entities** - What the user explicitly requested to test

### Example 1 - User specifies entity, PR has upstream changes

```
User: "Test BizChat CAAU"

PR Changed Files:
  M  IDEASInputMethod.ts (dimension - upstream of CAAU)
  M  IDEASDeploymentRing.ts (dimension - upstream of CAAU)
  M  BizChatCopilotFast_Com_CAAU_MetaConfig.json (CAAU config)
  M  BizChatCopilotFast_Con_CAAU_MetaConfig.json (CAAU config)

Analysis:
  ✅ BizChatCopilotFast_Com_CAAU - directly changed
  ✅ BizChatCopilotFast_Con_CAAU - directly changed
  ✅ IDEASInputMethod - upstream of CAAU, changed in PR → INCLUDE
  ✅ IDEASDeploymentRing - upstream of CAAU, changed in PR → INCLUDE
  ❌ BizChat_AV - NOT changed → SKIP
  ❌ BizChatHourly DataAcquisition - NOT changed → SKIP
  ❌ BizChatCopilotFinal_Com_CAAU - NOT changed → SKIP
```

### Example 2 - Only dimension changed, user specifies target entity

```
User: "Test the BizChat CAAU pipeline" (with dimension changes in PR)

PR Changed Files:
  M  IDEASInputMethod.ts (dimension)

Analysis:
  ✅ BizChatCopilotFast_Com_CAAU - user specified → INCLUDE
  ✅ IDEASInputMethod - upstream of CAAU, changed in PR → INCLUDE
  ❌ BizChat_AV - user did NOT specify, NOT directly changed → SKIP
  ❌ Other CAAU pipelines - user did NOT specify → SKIP
```

> **Note:** Standard dimensions are NOT products. When only a dimension changes, don't automatically test all its downstream consumers - ask user which entity to test.

### Document in Test File

When generating or updating `dev.ts`, include a comment block at the top noting changed files:

```typescript
/**
 * E2E Test: BizChatCopilotFast CAAU
 * 
 * PR Changed Files:
 * - M  IDEASInputMethod.ts (upstream dimension)
 * - M  IDEASDeploymentRing.ts (upstream dimension)
 * - M  BizChatCopilotFast_Com_CAAU_MetaConfig.json
 */
```

### Proceed to Generate Test File

After constructing the test plan, proceed directly to generate/update `dev.ts`. User approval is required **after** the test file is created, before deployment.

---

## Check Existing Test File

**ALWAYS check if `dev.ts` exists first:**
1. Read existing `dev.ts` in target folder
2. Compare entities with your requirements based on PR changes
3. Decide:
   - ✅ **Reuse** if it matches exactly (only includes changed entities)
   - ⚠️ **Update** if it includes extra entities that are NOT changed in PR

### Example - Existing dev.ts has extra entities

```
Existing dev.ts includes:
  - DataAcquisition.getEntities()
  - ActionView.getEntities()
  - ActionViewDaily.getEntities()
  - commercial.getEntities()        // BizChatCopilotFast_Com_CAAU
  - consumer.getEntities()          // BizChatCopilotFast_Con_CAAU
  - commercialFinal.getEntities()
  - consumerFinal.getEntities()
  - OldDaily views (CompliantWebChat, CWCCon, M365Chat)

PR Changed Files:
  M  IDEASInputMethod.ts
  M  IDEASDeploymentRing.ts
  M  BizChatCopilotFast_Com_CAAU_MetaConfig.json
  M  BizChatCopilotFast_Con_CAAU_MetaConfig.json

Analysis:
  ❌ DataAcquisition - NOT changed → REMOVE
  ❌ ActionView - NOT changed → REMOVE
  ❌ ActionViewDaily - NOT changed → REMOVE
  ✅ commercial (BizChatCopilotFast_Com_CAAU) - directly changed → KEEP
  ✅ consumer (BizChatCopilotFast_Con_CAAU) - directly changed → KEEP
  ❌ commercialFinal - NOT changed → REMOVE
  ❌ consumerFinal - NOT changed → REMOVE
  ❌ OldDaily views - NOT changed → REMOVE
  ✅ IDEASInputMethod - upstream of CAAU, changed in PR → ADD
  ✅ IDEASDeploymentRing - upstream of CAAU, changed in PR → ADD

Action: UPDATE dev.ts to include:
  - commercial.getEntities()
  - consumer.getEntities()
  - IDEASInputMethodBuilder.getEntities()
  - IDEASDeploymentRingBuilder.getEntities()
```

### Updated dev.ts example

```typescript
/**
 * E2E Test: BizChat CAAU (Hourly Commercial & Consumer)
 * 
 * PR Changed Files:
 * - M  IDEASInputMethod.ts (upstream dimension)
 * - M  IDEASDeploymentRing.ts (upstream dimension)
 * - M  BizChatCopilotFast_Com_CAAU_MetaConfig.json
 * - M  BizChatCopilotFast_Con_CAAU_MetaConfig.json
 * 
 * NOT included (not changed in PR):
 * - BizChat_AV, BizChat_AV_Daily, BizChatHourly DataAcquisition
 * - BizChatCopilotFinal_Com_CAAU, BizChatCopilotFinal_Con_CAAU
 */
import { dateTime } from "@nitro/nitro";
import commercial from "./BizChatCopilotFast_Com_CAAU";
import consumer from "./BizChatCopilotFast_Con_CAAU";

commercial.test(
    dateTime.utc(2026, 1, 7, 0),
    dateTime.utc(2026, 1, 7, 1),  // 1 hour window for hourly pipeline
    [
        // CAAU pipelines (directly changed in PR)
        // Upstream dimensions are auto-included as dependencies
        ...consumer.getEntities(),
    ],
    "BizChatCAAU_E2E"
);
```

### Why This Matters

- Testing unchanged entities wastes ADF resources and time
- Larger test plans = longer deployment and execution time
- Focus on validating only what changed in the PR
