# Outcome Layer (Usage Outcome)

## Overview

The Outcome layer generates active outcomes, lifecycle outcomes (New/Returning/Churned), feature action outcomes and outcome extension from aggregated CA+AU data.

| Aspect | Description |
|--------|-------------|
| **Purpose** | Generate outcomes based on config |
| **Input** | CA (Counted Actions) + AU (Active Users) output from upstream pipelines |
| **Output** | active outcomes, lifecycle outcomes (New/Returning/Churned), feature action outcomes, etc |
| **Template** | `UsageOutcomeV2_Main` |

### Key Concept: Pipeline Target (Audience + Entity)

A **pipeline target** is one unique **Audience × Entity** pair — e.g., `Commercial + User` or `Consumer + User`.

| Audience | Entity | Example pipeline target |
|----------|--------|------------------------|
| Commercial | User | `Commercial + User` |
| Consumer | User | `Consumer + User` |
| Neutral | Agent | `Neutral + Agent` |

**Why it matters:** Each pipeline target produces **one `.ts` file** and requires its own input interfaces, outcome IDs, and (optionally) derived dimensions. If the filtered outcomes span two pipeline targets (e.g., Commercial + Consumer, both User entity), the workflow generates **two** files and repeats the per-target prompts for each.

Throughout this document, "Audience + Entity combination" and "pipeline target" are interchangeable.

---

## Prerequisites

Before creating an Outcome pipeline:

### Outcome IDs Registered

- [ ] **Do you have existing Outcome IDs?**
  - **No** → Follow [outcome-registration.md](./outcome-registration.md) to register Outcome IDs first, then return here.
  - **Yes** → Provide ONE of the following:
    - **Option A: ID range(s)** - e.g., `3200-3250` or `3200-3210, 3250-3260`
    - **Option B: Outcome name suffix** - e.g., `M365Copilot` (matches `ReturningInLast7DaysM365Copilot`, `DailyActiveM365Copilot`, etc.)

**Outcome ID Lookup:**

> **Skip if outcomes were registered in this session.** If the user just completed [outcome-registration.md](./outcome-registration.md) during this conversation, the outcome IDs, names, types, and rolling periods are already known — go directly to Step 3 (Categorize) using the registration output instead of downloading the catalog.

1. **Download the catalog** using Helix CLI:
   ```bash
   npx -y bun .github/skills/telemetry/helix.ts download-repo-file \
       --url "https://o365exchange.visualstudio.com/O365%20Core/_git/PLSInterfaces?path=/sources/dev/UDMContracts/src/outcomes/outputs/IDEAsOutcomeCatalog.csv&_a=contents&version=GBmaster" \
       --output-dir ".tmp"
   ```

2. **Parse the CSV** and filter outcomes:
   - **CSV columns**: `OutcomeId,OutcomeName,Audience,Entity,Definition,ListOfDimensions,DefinitionDependencies,OutcomeExtensionName`
   - **If user provided ID range(s)**: Extract outcomes where `OutcomeId` falls within the range(s)
   - **If user provided name suffix**: Filter where `OutcomeName` ends with the suffix (case-insensitive) - e.g., suffix `M365Copilot` matches `DailyActiveM365Copilot`
   - **Extract distinct pipeline targets** (Audience + Entity pairs) from the filtered outcomes — these determine how many pipeline files to generate (used in Prompt 2)

3. **Categorize outcomes** by `OutcomeType` column (group **per pipeline target**):
   - `Active` → activeOutcomes
   - `Lifecycle` (Returning, New, Resurrected, Lapsed, Churned, RetainedNew) → lifeCycleOutcomes
   - `FeatureAction` (IsSeen, IsKept, IsRejected, IsTried, IsUndo, IsOffered) → featureActionOutcomes

4. **Group by rolling period**: Parse `OutcomeName` to extract rolling days (Daily=1, 7Days=7, 28Days=28, 30Days=30, 90Days=90, 180Days=180, 365Days=365, MTD skip set rolling days)

5. **Present to user** for confirmation before generating config

> "**Please provide your outcome identifiers:**
>
> - **Option A (ID ranges)**: `3200-3250` or `3200-3210, 3250-3260`
> - **Option B (Name suffix)**: `M365Copilot` or `BizChat`
>
> I will download IDEAsOutcomeCatalog.csv and automatically categorize the outcomes."

---

## File Structure

**IMPORTANT: Always generate pure TypeScript files.** Some existing Outcome folders use a JSON MetaConfig + thin `.ts` wrapper pattern (e.g., `*_MetaConfig.json` + `.ts` that calls `new OutcomeBuilder(path.join(__dirname, "..._MetaConfig.json"), context)`). This skill must NOT use that pattern. Always generate a single `.ts` file per pipeline target with the full `OutcomeParameterConfig` object inline, passed directly to `new OutcomeBuilder(outcomeConfig, context)`. The JSON MetaConfig pattern is legacy and not recognized by `yarn always-on:single`.

```
src/AlwaysOn/configs/Outcome/{ProductName}/
├── {DatasetName}_{Audience1}_Outcome.ts   # One file per pipeline target
├── {DatasetName}_{Audience2}_Outcome.ts   # e.g., 2 targets → 2 files
└── ...
```

---

## FIRST ACTION: Interactive Information Gathering

> **Ask about Outcome IDs first.** Many fields (dataset name, audience, entity type) are already collected during outcome registration — skip redundant questions when possible.

---

## Interactive Workflow

### Prompt 1: Outcome IDs (ASK FIRST)

> "Let's create an Outcome pipeline.
>
> **Do you have existing Outcome IDs?**
>
> - **Yes** → Provide ONE of the following:
>   - **Option A (ID ranges)**: `3200-3250` or `3200-3210, 3250-3260`
>   - **Option B (Name suffix)**: `M365Copilot` or `BizChat`
> - **No** → I'll guide you through outcome registration first using [outcome-registration.md](./outcome-registration.md), then return here.
>
> I will download IDEAsOutcomeCatalog.csv and automatically categorize the outcomes."

**Routing:**

| Response | Action |
|----------|--------|
| **No** | Follow [outcome-registration.md](./outcome-registration.md) to register Outcome IDs first. After registration is complete, **return here** — skip the Outcome ID Lookup (IDs, names, types, and rolling periods are already known from registration output). Go directly to Prompt 2. |
| **Yes** | Perform the **Outcome ID Lookup** (download catalog, parse, categorize — see Prerequisites section above). Then proceed to Prompt 2. |
| **Just completed registration in this session** | Skip the Outcome ID Lookup entirely — outcome IDs, names, types, and rolling periods are already known. Go directly to Prompt 2. |

### Prompt 2: Pipeline Identity

> **Infer Audience & Entity type from available data.** These can come from TWO sources:
>
> **Source A — Registration entity profile** (if user just completed [outcome-registration.md](./outcome-registration.md)):
>
> | Entity Profile | Audience | Entity Type |
> |---|---|---|
> | `IDEAsCommercialUserProfile` | Commercial | User |
> | `IDEAsConsumerPuid` | Consumer | User |
> | All other profiles | **MUST confirm with user** | **MUST confirm with user** |
>
> **Source B — Downloaded catalog CSV** (if user provided existing Outcome IDs):
> - `Audience` column → Commercial / Consumer / Neutral
> - `Entity` column → User / Agent / Device
> - Extract **distinct pipeline targets** from the filtered outcomes
>
> **IMPORTANT**: If neither source provides a clear mapping, you **MUST** ask the user to confirm Audience and Entity type.

> "**Pipeline Identity** (confirm or provide):
> - Dataset name? (e.g., `M365Copilot`, `BingCopilot`) - *skip if known from registration/CA/AU*
> - Audience(s)? `Commercial`, `Consumer`, `Neutral` (can be **multiple**) - *infer from registration profile or catalog CSV, confirm with user*
> - **Entity type?** `User` or `Agent` or `Device` - *infer from registration profile or catalog CSV, confirm with user*
> - **Entity ID column name?** (e.g., `UserId`, `AgentId`, `DeviceId`) **MUST confirm with user - no default**
>
> **Data Boundaries:**
> - Which boundaries? `ROW`, `EUDB`, or both? (default: both for Commercial, ROW-only for Consumer)
> - **IMPORTANT**: Consumer Outcome pipelines only exist in ROW. If user selects Consumer + EUDB, override to `["ROW"]` and inform the user.

**After Prompt 2, determine the list of pipeline targets.** Each target generates a separate `.ts` file.

> **Example:** User selects `Commercial` + `Consumer` with `User` entity → **2 pipeline targets**:
> 1. Commercial + User
> 2. Consumer + User
>
> Prompts 3 and 4 must be asked **once per target**.

### Prompt 3 & 4: Per-Target Loop

**For EACH pipeline target**, ask Prompt 3 and Prompt 4 separately:

#### Prompt 3: Input Interface (ask per target)

First check if this pipeline target has Feature Action Outcomes (determined from Prompt 1 categorization).

> **If NO Feature Action Outcomes:**
>
> "**[{Audience} + {EntityType}] Input Data Interface:**
> - AU interface name? (e.g., `Usr_Com_SND_AU_M365Copilot_Int`)
> - Cross-workspace? → `inputDataInterface.dataFactoryLinkedService`?"

> **If Feature Action Outcomes EXIST:**
>
> "**[{Audience} + {EntityType}] Input Data Interfaces:**
> - **AU interface name?** (e.g., `Usr_Com_SND_AU_M365Copilot_Int`)
> - **CA interface name?** (e.g., `Usr_Com_SND_CA_M365Copilot_Int`) — must be a **separate** interface from AU
> - Cross-workspace? → `dataFactoryLinkedService` for both AU and CA?"

**Note:** When no Feature Action Outcomes, `CAInputDataInterface` and `featureActionOutcomes` are excluded from the generated config entirely.

#### Prompt 4: Derived Dimensions (ask per target, optional)

> "**[{Audience} + {EntityType}] Do you need derived UDM dimensions?**
>
> Derived dimensions are computed at outcome time by joining external views.
> See the COMMERCIAL and CONSUMER template blocks in [outcome-pipeline-template.md](../templates/outcome-pipeline-template.md) for the full configuration.
>
> - **Yes** → Use the corresponding audience template block(line ) from `outcome-pipeline-template.md` (Commercial or Consumer). For Commercial, ask which columns from CopilotEnabledUsers are needed.
> - **No** → Skip this step (`derivedUDMDimensions: []`)"

**Example flow with 2 pipeline targets:**
```
Target 1 — Commercial + User:
  Prompt 3: Has FA outcomes? → Yes: ask AU + CA interfaces. No: ask AU only.
  Prompt 4: Derived dimensions?
Target 2 — Consumer + User:
  Prompt 3: Has FA outcomes? → Yes: ask AU + CA interfaces. No: ask AU only.
  Prompt 4: Derived dimensions?
→ Generate 2 files:
  - {DatasetName}_Commercial_Outcome.ts
  - {DatasetName}_Consumer_Outcome.ts
```

---

## Step 2: Parse User Response

### Auto-Parse Dimensions

Parse dimensions from the **upstream CA/AU input interface**. The input interface columns define what dimensions are available for the Outcome layer.

**Source of Truth:** `inputDataInterface.staticDimensions` from the AU input view schema. If Feature Action Outcomes exist, also `CAInputDataInterface.staticDimensions` from the **separate** CA interface provided by the user.

**Parsing Rules:**
1. Parse **every column** from the input interface schema
2. For each column:
   - If column name is `FeatureActionTypeKey`, `UserId`, `UserIdSpace`, `OMSTenantId`, `OS_FullVersion`, `Date`, `ClientTime`, `SessionId`, `Name`,`IsInternalUser` → **skip** (do not add anywhere)
   - If column name is `ActionCount` → add to `customizedMeasures` array (appended after staticDimensions):
     ```typescript
     customizedMeasures: [{ name: "ActionCount", type: "long", description: "Action Count" }]
     ```
   - If column name ends with `Key` → add to staticDimensions with `isUDMDim: true`
   - Otherwise → add to staticDimensions with `isUDMDim: false`
3. Copy `type` and `privacyCategory` directly from source column

**Example - Parsing from Input Interface:**

If upstream AU or CA interface has:
```typescript
staticDimensions: [
    { name: "ProductKey", type: "long", privacyCategory: "None" },
    { name: "FeatureKey", type: "long", privacyCategory: "None" },
    { name: "AppPlatformKey", type: "long", privacyCategory: "None" },
    { name: "Application", type: "string", privacyCategory: "None" },
]
```

### Auto-Fill Defaults

| Field | Default Value |
|-------|---------------|
| `templateName` | `"UsageOutcomeV2_Main"` |
| `version` | `1` |
| `dataBoundaries` | `["ROW", "EUDB"]` for Commercial; `["ROW"]` for Consumer (Consumer Outcome pipelines only exist in ROW) |
| `pipelineSettings.enabled` | `true` |
| `pipelineSettings.tokenAllocation` | `100` |
| `pipelineSettings.maxConcurrency` | `1` |
| `pipelineSettings.expiryTimeInDays` | `540` |
| `pipelineSettings.monitoringEnabled` | `false` |
| `fastViewConfig.lookbackDays` | `4` |
| `activeOutcomes.sla` | `"2.00:00:00"` + AU delay (e.g., delay=`0.20:00:00` → sla=`"2.20:00:00"`) |
| `lifeCycleOutcomes.sla` | `"2.00:00:00"` + AU delay (e.g., delay=`0.20:00:00` → sla=`"2.20:00:00"`) |
| `featureActionOutcomes.sla` | `"3.00:00:00"` + AU delay (e.g., delay=`0.20:00:00` → sla=`"3.20:00:00"`) |

---

## Step 3: Generate Outcome Pipeline(s)

Use the template file to generate the Outcome pipeline configuration. **Repeat for EACH pipeline target** from Prompt 2.

**Template:** [outcome-pipeline-template.md](../templates/outcome-pipeline-template.md)

### Generation Steps (per pipeline target)

**For each pipeline target**, perform steps 1–7:

1. **Copy template** from `outcome-pipeline-template.md`
2. **Replace placeholders** with collected values for **this target**:
   - `{DatasetName}` → from Prompt 2 (or registration Q3a)
   - `{Commercial|Consumer|Neutral}` → the Audience for this target
   - `{User|Agent|Device}` → the Entity type for this target
   - `{UserId|AgentId|DeviceId}` → from Prompt 2
   - `{PipelineStartDate}` → use today's date in format `"YYYY-MM-DDT00:00:00Z"`
   - `{ID}` → replace with Outcome IDs from Prompt 1 **filtered to this pipeline target**

3. **Update INPUT_DIMENSIONS** with columns from upstream interfaces (apply parsing rules from Step 2):
   - **AU schema** → `inputDataInterface.staticDimensions`
     - If AU source has `ActionCount` → add `inputDataInterface.customizedMeasures`:
       ```typescript
       customizedMeasures: [{ name: "ActionCount", type: "long", description: "Action Count" }]
       ```
   - **If Feature Action Outcomes exist:** also parse the separate CA interface schema using the same rules above → `CAInputDataInterface.staticDimensions` and `CAInputDataInterface.customizedMeasures`
   - Skip `FeatureActionTypeKey`, `UserId`, `UserIdSpace`, `OMSTenantId`, `OS_FullVersion`, `Date`, `ClientTime`, `SessionId`, `Name`,`IsInternalUser` column (do not add anywhere)
   - Add `isUDMDim: true` for columns ending with `Key`
   - Add `isUDMDim: false` for other columns

4. **Update interface names**:
   - `inputDataInterface.name` → AU interface from Prompt 3
   - **If Feature Action Outcomes exist:** add `CAInputDataInterface` with `name` → CA interface from Prompt 3, `staticDimensions` and `customizedMeasures` from the separate CA schema
   - **If NO Feature Action Outcomes:** do NOT include `CAInputDataInterface` or `featureActionOutcomes` in the config at all

5. **Fill outcome lists** with IDs from Prompt 1:
   - `activeOutcomes.outcomeList` → Active Outcome IDs (format: `{ name, id, rollingDays }`)
   - `lifeCycleOutcomes.outcomeList` → Lifecycle Outcome IDs (format: `{ rollingDays, details: [{ name, id }] }`) - **Aggregate outcomes with the same rolling days into one object**
   - `featureActionOutcomes.outcomeList` → Feature Action Outcome IDs (format: `{ rollingDays, details: [{ name, id }] }`) - **Aggregate outcomes with the same rolling days into one object**
   
   **Lifecycle/FeatureAction format example (aggregated by rolling days):**
   ```typescript
   outcomeList: [
       { rollingDays: 1, details: [{ name: "IsSeenDailyM365Copilot", id: 37 }, { name: "IsTriedDailyM365Copilot", id: 39 }] },
       { rollingDays: 7, details: [{ name: "IsSeenInLast7DaysM365Copilot", id: 38 }, { name: "IsTriedInLast7DaysM365Copilot", id: 40 }] }
   ]
   ```

6. **Configure derivedUDMDimensions** (if user said Yes in Prompt 4):
   - Uncomment `derivedUDMDimensions` section in template
   - Update `columns` array with user-selected columns from CopilotEnabledUsers
   - Update `logicAfterJoin` parameters to match selected columns
   - If AU/CA does NOT have `FeatureEntryPointKey`:
     - Remove `IDEASFeatureEntryPoint_v1` from `ValuableCopilotInteractionKey.dependentUDMDimViews`
     - Change `mappingFunction` to: `"GetVCIKey(ProductName, FeatureName)"`
   - **IMPORTANT: If audience is Consumer**: Do NOT include `M365CopilotEnabledKey` or any dimension that joins on `OMSTenantId` -- Consumer entities lack tenant IDs and the scaffold will fail with `TypeError: Cannot read properties of undefined (reading 'eq')`. Use `derivedUDMDimensions: []` or Consumer-specific alternatives (e.g., `CopilotPaidLicenseModel2_Int` for LicenseModelKey).

7. **Save file** to: `src/AlwaysOn/configs/Outcome/{ProductName}/{DatasetName}_{Audience}_Outcome.ts`

**Repeat steps 1–7 for the next pipeline target until all are generated.**

### Validation Prompt

> **Outcome pipeline(s) generated!**
>
> **Files created:**
> *(one file per pipeline target)*
> - `src/AlwaysOn/configs/Outcome/{ProductName}/{DatasetName}_{Audience1}_Outcome.ts`
> - `src/AlwaysOn/configs/Outcome/{ProductName}/{DatasetName}_{Audience2}_Outcome.ts`
> - ...
>
> **Please verify for EACH file:**
> - [ ] `pipelineSettings.pipelineStartDate` - correct start date?
> - [ ] `inputDataInterface.name` - matches upstream AU output?
> - [ ] If Feature Action Outcomes: `CAInputDataInterface` present with separate CA interface? If no FA outcomes: `CAInputDataInterface` and `featureActionOutcomes` absent?
> - [ ] All outcome IDs are filled in correctly (filtered to correct pipeline target)
> - [ ] Dimensions match upstream CA/AU output
> - [ ] `derivedUDMDimensions` configured correctly? (if needed)
> - [ ] `ValuableCopilotInteractionKey` adjusted if no FeatureEntryPointKey? (remove IDEASFeatureEntryPoint_v1, update mappingFunction)
>
> **Reply 'done' when ready to test."

---

## Step 4: Test Pipeline(s)

After user confirms 'done', run test **for each generated file**:

```powershell
cd sources/dev/NitroUMDP
# Run for each pipeline target
npx tsx src/AlwaysOn/configs/Outcome/{ProductName}/{DatasetName}_{Audience1}_Outcome.ts
npx tsx src/AlwaysOn/configs/Outcome/{ProductName}/{DatasetName}_{Audience2}_Outcome.ts
```