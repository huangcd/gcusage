---
name: data-onboarding
description: "Guides building Nitro V2 data pipelines for new data onboarding. USE WHEN: user says 'onboard data', 'create DA pipeline', 'create AV pipeline', 'create CAAU pipeline', 'create Outcome pipeline', 'data acquisition', 'action view', 'aggregation', 'usage outcome', 'new data source', 'new telemetry', 'new product data', 'acquire external data', 'create pipeline for [data source]', 'build ingestion pipeline', 'onboard [signal/telemetry]'. Supports DA, AV, CAAU, and Outcome layers. IMPORTANT: After generating pipeline, ALWAYS ask user if they want to test and follow nitro-test skill for E2E testing."
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "0.0.3-beta"
  works-best-at: NitroUMDP
  telemetry: "required"
  categories:
    - "Data Engineering"
  howitworks: >
    Analyzes new data requirements, generates TypeScript pipeline configs, 
    creates ScopeConnector definitions, generates MetaConfig JSON, and builds 
    pure TypeScript data acquisition workflows using Nitro V2 framework.
  usageexample: >
    onboard BingAds data, create DA pipeline for Teams metrics, 
    acquire external API data, build ingestion for new telemetry source
  feature: >
    TypeScript pipeline generation, ScopeConnector creation, MetaConfig authoring, 
    Data Acquisition layer support, Pure TypeScript approach
  demo_videos:
    - title: "Data Acquisition Pipeline Overview"
      url: "https://microsoft.sharepoint.com/teams/szo365fnd/ODIN/_layouts/15/stream.aspx?id=%2Fteams%2Fszo365fnd%2FODIN%2FShared%20Documents%2FODIN%2FData%20Contract%2FDataX%2FVideos%2Fdata%2Dacquisition%2Emp4&referrer=StreamWebApp%2EWeb&referrerScenario=AddressBarCopied%2Eview%2E57ebeca9%2D7e3a%2D4876%2D92e9%2D14b9276d0511"
      embedUrl: "https://microsoft.sharepoint.com/teams/szo365fnd/ODIN/_layouts/15/embed.aspx?UniqueId=f909bbdc-9729-4090-a8b9-73f8059422a5&embed=%7B%22ust%22%3Atrue%2C%22hv%22%3A%22CopyEmbedCode%22%7D&referrer=StreamWebApp&referrerScenario=EmbedDialog.Create"
      description: "Complete walkthrough of building Data Acquisition pipelines using the data-onboarding skill"
    - title: "Data Onboarding Usage Stack Walkthrough"
      url: "https://microsoft.sharepoint.com/teams/szo365fnd/ODIN/_layouts/15/stream.aspx?id=%2Fteams%2Fszo365fnd%2FODIN%2FShared%20Documents%2FODIN%2FData%20Contract%2FDataX%2FVideos%2Fdata%2Donboarding%20%28usage%20stack%29%2Emp4&referrer=StreamWebApp%2EWeb&referrerScenario=AddressBarCopied%2Eview%2Eba028337%2Dc88a%2D43cd%2D956b%2Dffe7980a9caf"
      embedUrl: "https://microsoft.sharepoint.com/teams/szo365fnd/ODIN/_layouts/15/embed.aspx?UniqueId=53e62afa-2c82-43bf-a02e-7846184ee56e&embed=%7B%22ust%22%3Atrue%2C%22hv%22%3A%22CopyEmbedCode%22%7D&referrer=StreamWebApp&referrerScenario=EmbedDialog.Create"
      description: "Detailed demonstration of the data onboarding usage stack and TypeScript workflow"
---

# Data Onboarding Skill

## Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name data-onboarding --action read-skill
```

---

## Prerequisites (REQUIRED)

**Run these checks before any other action:**

### Step 1: Check AlwaysOn Setup
```powershell
cd sources/dev/{Workspace}
Test-Path "src/AlwaysOn/configs"
```

### Step 2: Handle Result

| Result | Action |
|--------|--------|
| **`False`** | STOP and tell user: "Please set up AlwaysOn first: **https://aka.ms/nitrohelix**" |
| **`True`** | **MUST run** the update command below (do NOT skip!) |

### Step 3: Update AlwaysOn (MANDATORY when True)

**WARNING: This step is REQUIRED - do NOT skip even if AlwaysOn already exists!**

```powershell
npx artifacts-npm-credprovider -c .\.npmrc; yarn add @labs/alwayson@latest
```

> **CRITICAL**: Do NOT proceed to information gathering until BOTH Step 1 check passes AND Step 3 update completes!

Build Nitro V2 data pipelines for onboarding new data sources using pure TypeScript.

---

## Pipeline Layers Overview

Data onboarding in Nitro V2 follows a layered architecture:

| Layer | Purpose | Input | Output | Status |
|-------|---------|-------|--------|--------|
| **DA** (Data Acquisition) | Ingest raw data from external sources | Raw signals (Kusto, ADLS, Cosmos, etc.) | Standardized data | Available |
| **AV** (Action View) | Filter and clean action data | DA output | Clean action-level views | Available |
| **CA+AU** (Counted Action + Active User) | Aggregate actions and user metrics | AV output | Date-level counts, user metrics | Available |
| **Outcome** (Usage Outcome) | Generate active, lifecycle, feature action outcomes | CA+AU output | Active/Lifecycle/Feature Action outcomes | Available |

### DA Variants + Shared Downstream Layers

- **Variant A (Copilot data source from OTel/Aria):** `da-layer-eventCopilot.md`
- **Variant B (Product/Non-Copilot data source from OTel/Aria):** **TODO - skill not available yet**
- **Variant C (Other DA):** `da-layer-other.md`
- **AV/CAAU/Outcome logic remains the same framework-wise**
- **AV input wiring depends on upstream DA source types** (see AV Multi-Source Input below)

### AV Multi-Source Input Wiring (IMPORTANT)

An AV pipeline can read from **one or more** upstream source types. During AV creation, determine which source types the user has, read each one in the Script mapper, map columns to AV output schema, and **union them all**.

| Source type | How to read in AV Script mapper | Import |
|-------------|-------------------------------|--------|
| **Aria Copilot Event** (ariaCopilotEvent) | `query.read(NitroUMDPContracts.AriaEventHourlyFast_v1).withArgs({ Workload: "<WorkloadName>" }).toDynamic()` | `import { NitroUMDPContracts } from "@labs/datacontracts";` |
| **OTel Copilot Event** (otelCopilotEvent) | `query.read(NitroUMDPContracts.OtelEventHourlyFast_v1).withArgs({ Workload: "<WorkloadName>" }).toDynamic()` | `import { NitroUMDPContracts } from "@labs/datacontracts";` |
| **DA-other** (standard DA output) | `query.read(ExposedView_Int_V1).toDynamic()` | `import ExposedView_Int_V1 from "@alwaysOn/exposeViews/<ViewName>";` |

**Rules:**
1. Ask the user which source types this AV should consume (can be 1, 2, or all 3).
2. For each source type, add a read + column-mapping block in the Script mapper.
3. Union all mapped sources using `.unionByName(otherSource, "all", true)`.
4. The column mapping for each source differs (DA-other columns match DA output; Aria/OTel columns come from EventCopilot schema).
5. For Aria/OTel sources, always pass the `Workload` argument matching the workload name from the metaconfig.

### Layer Dependencies

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│     DA      │ ──► │     AV      │ ──► │   CA + AU   │ ──► │   Outcome   │
│  (Ingest)   │     │(Filter/Clean)│     │ (Aggregate) │     │            │
└─────────────┘     └─────────────┘     └─────────────┘     └─────────────┘
```

---

## When to Use Each Layer

### DA (Data Acquisition)

Use when you need to:

| Scenario | Description |
|----------|-------------|
| **New data source** | Onboard data from a new Kusto cluster, ADLS path, or Cosmos stream |
| **New telemetry** | Ingest a new telemetry signal that doesn't exist in the pipeline |
| **New product** | Add data for a new product/feature to the data platform |
| **External data** | Acquire data from external sources outside your current pipeline |

### AV (Action View)

Use when you need to:

| Scenario | Description |
|----------|-------------|
| **Clean action data** | Filter test users, invalid actions from DA output |
| **Apply data quality** | Add validation and quality rules |
| **Join dimensions** | Integrate standard numeric dimensions (SND) |
| **Prepare for aggregation** | Ready data for CAAU pipelines |

**Reference**: [av-layer.md](references/av-layer.md)

### CAAU (Counted Actions + Active Usage)

Use when you need to:

| Scenario | Description |
|----------|-------------|
| **Aggregate actions** | Count actions by user/tenant/day (CA) |
| **User metrics** | Calculate active users, usage patterns (AU) |
| **Defragmentation** | Consolidate user IDs across devices |
| **External views** | Export CA and AU views for downstream consumption |

**Reference**: [ca-au-layer.md](references/ca-au-layer.md)

### Outcome (Usage Outcome)

Use when you need to:

| Scenario | Description |
|----------|-------------|
| **Active outcomes** | Generate active outcomes from CA+AU data |
| **Lifecycle outcomes** | Track New/Returning/Churned/Resurrected users |
| **Feature action outcomes** | IsSeen/IsKept/IsRejected metrics |

**Reference**: [outcome-layer.md](references/outcome-layer.md)

---

## Pure TypeScript Approach

**This skill uses pure TypeScript for all pipeline definitions.** No JSON MetaConfigs or SCOPE code.

| Avoid | Use Instead |
|---------|----------------|
| JSON MetaConfig files | TypeScript parameter config objects |
| `query.code()` with SCOPE | Transform API (`withColumns`, `where`, `join`, etc.) |
| Repeating schema definitions | Shared schema objects/constants |
| Hardcoded paths in strings | TypeScript constants and path builders |

**Why Pure TypeScript?**
- Full type safety and IntelliSense support
- Compile-time validation of schemas
- Easier refactoring and maintenance
- Consistent patterns across all layers

---

## Pipeline Builder Pattern

Each layer has a corresponding **Pipeline Builder** class that handles pipeline registration and execution:

| Layer | Builder Class | Parameter Type | Status |
|-------|---------------|----------------|--------|
| **DA** | `DataAcquisitionBuilder` | `DataAcquisitionParameterConfig` | Available |
| **AV** | `ActionViewBuilder` | `ActionViewParameterConfig` | Available |
| **CA+AU** | `AggregationBuilder` | `AggregationParameterConfig` | Available |
| **Outcome** | `OutcomeBuilder` | `OutcomeParameterConfig` | Available |

### Builder Usage (DA Example)

```typescript
import { DataAcquisitionBuilder, DataAcquisitionParameterConfig } from "@labs/alwayson";
import { context } from "@alwaysOn/index";

// Define config as TypeScript object
const config: DataAcquisitionParameterConfig = {
    dataSetName: "MyDataset",
    dataBoundaries: ["ROW", "EUDB"],
    // ... see layer reference docs for full config
};

// Register builder with TypeScript config
export const MyDatasetBuilder = new DataAcquisitionBuilder(config, context).register();
```

### Testing Pipelines

```typescript
if (path.resolve(process.argv[1]) === __filename) {
    builder.test(dateTime.utc(2025, 10, 15), dateTime.utc(2025, 10, 16), [], "MyPipeline_Test");
}
```

---

## File Structure Pattern

```
src/AlwaysOn/configs/{PipelineName}/
└── {PipelineName}.ts              # All-in-one: config, schema, transform, builder
```

Or with extracted schema (optional):

```
src/AlwaysOn/configs/{PipelineName}/
├── {PipelineName}.ts              # Main pipeline (imports schema)
└── {PipelineName}Schema.ts        # Shared schema definitions
```

> **Note**: The pure TypeScript approach consolidates everything into a single `.ts` file. Extract schema to a separate file only when it's shared across multiple pipelines.

---

## Common Pipeline Components

### Schema Definition Pattern

**Define once, reuse everywhere** - avoid repeating schemas:

```typescript
// Define output schema with descriptions
const OUTPUT_SCHEMA = [
    { name: "Date", type: "DateTime", privacyCategory: "None", columnDescription: "Activity Date" },
    { name: "TenantId", type: "string", privacyCategory: "OII", columnDescription: "Tenant identifier" },
    { name: "UserId", type: "string", privacyCategory: "EUPI", columnDescription: "User identifier" },
];

// Derive dataCleanChain schema (without descriptions)
const DATA_CLEAN_COLUMNS = OUTPUT_SCHEMA.map(({ name, type, privacyCategory }) => ({ name, type, privacyCategory }));
```

### Transform Pattern

```typescript
transform: (ctx, query) => {
    let output = ctx.getInputGroup("InputGroupName");
    
    // Filter by window
    output = output.where((columns) => {
        return columns.dateTime("Date").eq(query.variables.windowStartTime);
    });
    
    // Add computed columns
    output = output.withColumns((cols, lang) => ({
        NormalizedValue: lang
            .case(cols.string("RawValue").isNullOrWhiteSpace(), lang.string.literal("Unknown"))
            .else(cols.string("RawValue")),
    }));
    
    ctx.setOutputGroup("OutputAlias", output);
},
```

---

## Layer References

**Before choosing a layer reference**, apply this routing rule:

| Condition | Action |
|----------|--------|
| **CopilotUTel/CopilotAria onboarding** (source is **OTel (UTel)** or **Aria**, or user explicitly asks to update `otelCopilotMetaconfigs` / `ariaCopilotMetaconfigs`) | **Use peer reference**: [da-layer-eventCopilot.md](references/da-layer-eventCopilot.md) |
| **EventProduct DA onboarding** (source is **OTel (UTel)** or **Aria**, but data is product data) | **TODO**: no existing skill covers this case yet; mark as pending and do not route to current DA references |
| **Other Copilot DA onboarding** (not UTel/Aria) | Continue with Other DA workflow below |
| Any other onboarding case | Continue with Other DA workflow below |

**Why?** Only CopilotUTel/CopilotAria onboarding uses this **config-driven metaconfig flow**. This is a separate peer flow from other DA/AV/CAAU/Outcome references.

**For CopilotUTel/CopilotAria:**
1. Read [da-layer-eventCopilot.md](references/da-layer-eventCopilot.md)
2. Follow that workflow to update EventCopilot metaconfigs

**Below is layer reference:**

| Layer | Reference | Status |
|-------|-----------|--------| 
| **Data Acquisition (DA) for Copilot data source from OTel/Aria** | [da-layer-eventCopilot.md](references/da-layer-eventCopilot.md) | Available |
| **Data Acquisition (DA) for Product data source from OTel/Aria** | Unavailable | Unavailable |
| **Data Acquisition (DA) for other data source besides OTel/Aria** | [da-layer-other.md](references/da-layer-other.md) | Available |
| **Action View (AV)** | [av-layer.md](references/av-layer.md) | Available |
| **Counted Action + Active User (CA+AU)** | [ca-au-layer.md](references/ca-au-layer.md) | Available |
| **Outcome Extension Registration** (PLSInterfaces) | [outcome-registration.md](references/outcome-registration.md) | Available |
| **Usage Outcome** | [outcome-layer.md](references/outcome-layer.md) | Available |

---

## Quick Start

Choose based on what you need:

| Need | Action |
|------|--------|
| **New data source → Full pipeline** | Create DA → AV → CAAU (use dev.ts for testing) |
| **Just ingest data** | Create DA only |
| **Have DA, need action views** | Create AV |
| **Have AV, need aggregation** | Create CAAU |
| **Have CAAU, need usage outcomes** | Create Outcome (independent layer) |

> **Note:** Outcome layer is independent and can be created separately when you have existing CA+AU outputs.

Follow the interactive workflow in respective layer reference docs.

---

## E2E Testing with dev.ts

When creating multiple layers (DA→AV→CAAU), use a `dev.ts` file to test the entire chain in one test plan.

> ** CRITICAL**: When generating dev.ts, you MUST read **[test-file-templates.md](../nitro-test/references/test-file-templates.md)** first! Use `...Builder.getEntities()` to collect entities from ALL layers (DA + AV + CAAU). Never pass an empty array `[]` to `test()`.

See **[nitro-test skill](../nitro-test/SKILL.md)** for complete testing workflow.

**Quick Reference:**
```powershell
cd sources/dev/{Workspace}
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{ProductName}/dev.ts
```

---

## After Pipeline Generation

### Step 1: Generate Output (REQUIRED - After EACH Layer)

> **CRITICAL**: Run this command **immediately after creating each layer's .ts file** (DA, AV, CAAU). Do NOT wait until all layers are created!

```powershell
cd sources/dev/{Workspace}
yarn always-on:single ./src/AlwaysOn/configs/{Product}/{Layer}/{PipelineName}/{PipelineName}.ts
```

**Workflow:**
```
Create DA .ts file → yarn always-on:single (DA) → Create AV .ts file → yarn always-on:single (AV) → Create CAAU .ts file → yarn always-on:single (CAAU) → yarn always-on:single (Outcome) → Test
```

| After Creating | Run |
|----------------|-----|
| DA pipeline .ts | `yarn always-on:single ./src/AlwaysOn/configs/{Product}/DataAcquisition/{Name}.ts` |
| AV pipeline .ts | `yarn always-on:single ./src/AlwaysOn/configs/{Product}/AV/{Name}_AV.ts` |
| CAAU pipeline .ts | `yarn always-on:single ./src/AlwaysOn/configs/{Product}/CAAU/{Name}_CAAU.ts` |
| Outcome pipeline .ts | `yarn always-on:single ./src/AlwaysOn/configs/Outcome/{Product}/{Name}_{Audience}_Outcome.ts` |

### Step 2: Ask About Downstream Layers (DA/AV only)

**MANDATORY proactive follow-up after DA completion:**
- After DA is generated (and optional DA test decision is captured), always ask whether the user wants to continue with **full stack**: `DA + AV + CAAU + Outcome`.
- Do not stop at DA by default unless the user explicitly says to stop.

**If just completed DA or AV layer**, ask user about creating downstream layers:

> "**{LayerName} pipeline generated!**
>
> **Would you like to create downstream layers?**
>
> | Option | Description |
> |--------|-------------|
> | **1. Continue to {NextLayer}** | Create {NextLayer} layer now |
> | **2. Full pipeline (→ CAAU)** | Create all remaining layers (more efficient - one test plan) |
> | **3. Skip** | Stop here, test current layer only |
>
> *(Recommended: Option 2 for new data sources - creates DA → AV → CAAU, then runs one E2E test)*"

**Flow chart:**
```
DA completed
    ├─► "Continue to AV" ──► Create AV ──► Ask again (AV → CAAU?)
    ├─► "Full pipeline"  ──► Create AV + CAAU ──► Single test plan for all
    └─► "Skip"           ──► Test DA only
    
AV completed
    ├─► "Continue to CAAU" ──► Create CAAU ──► Proceed to testing
    └─► "Skip"             ──► Test DA + AV only
    
CAAU completed
    └─► Proceed to testing
    
Outcome (Independent Layer)
    └─► Created separately when user has existing CA+AU outputs
```

### Step 3: Testing (After All Layers Complete)

> **PREREQUISITE**: Ensure `yarn always-on:single` has been run for EACH layer before testing!

**If user chose "Full pipeline" or completed all layers**, use a single dev.ts to test the entire chain:

> "All layers created!
>
> **Ready for E2E testing?** This will:
> 1. Build the workspace (`yarn compile && yarn package`)
> 2. Deploy DA → AV → CAAU to test ADF
> 3. Run the full pipeline chain
> 4. Verify output data at each layer
>
> Reply 'yes' to test, or 'no' to skip."

> **Note:** Outcome layer is tested separately since it depends on very long time CA+AU data.

**If user chose "Skip" at any layer**, test only completed layers:

> "**Would you like to test the current layer(s) now?**
>
> Reply 'yes' to proceed with E2E testing, or 'no' to skip."

### If User Says Yes to Testing:

1. **Read the nitro-test skill**: `.github/skills/nitro-test/SKILL.md`
2. **Send telemetry** for reading nitro-test skill
3. **BUILD WORKSPACE (MANDATORY)**:
   ```powershell
   cd sources/dev/{Workspace}
   yarn compile && yarn package  # Takes ~5 minutes, monitoring result
   ```
   > **CRITICAL**: Do NOT proceed to deployment until build completes successfully!
4. **Follow nitro-test workflow**:
   - Verify MCP server is running
   - Create/update dev.ts test file (include all completed layers)
   - Get user approval
   - Deploy to test ADF
   - Monitor pipeline status
   - Verify output data

### Quick Test Command

> **MUST run `yarn compile && yarn package` before deploying test!**

```powershell
cd sources/dev/{Workspace}
yarn compile && yarn package  # Build first!
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{PipelineName}/dev.ts
```

### Common Test Issues

| Issue | Solution |
|-------|----------|
| ADF quota exceeded | Use `mcp_alwayson-mcp_list_test_adfs` to list, then `mcp_alwayson-mcp_delete_test_adfs` to delete old ones |
| Missing DLLs | Run `yarn compile` in the workspace |
| Test date issues | Use a recent date (today - 5 days) |
| ScriptMapper errors | Ensure `yarn always-on:single` was run for upstream layers first |

**Full testing guide**: [nitro-test skill](../nitro-test/SKILL.md)

---

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "onboard data", "data onboarding", "new data source"
- "new telemetry", "new product data", "acquire external data"
- "create DA pipeline", "data acquisition pipeline"
- "create AV pipeline", "action view pipeline"
- "create CAAU pipeline", "aggregation pipeline", "CA+AU"
- "counted actions", "active usage", "active users"
- "create Outcome pipeline", "usage outcome", "outcome layer"
- "active", "lifecycle outcomes", "feature action outcomes"
- "onboard [signal name]"

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| New DA | "Create a DA pipeline for BizChat telemetry" | Read da-layer-other.md, create TypeScript pipeline |
| New AV | "Create an AV pipeline for my data" | Read av-layer.md, create AV TypeScript config |
| New CAAU | "Create CAAU for aggregation" | Read ca-au-layer.md, create CAAU TypeScript config |
| New Outcome | "Create Outcome pipeline for usage metrics" | Read outcome-layer.md, create Outcome TypeScript config |
| Full stack | "Create DA/AV/CAAU/Outcome for new product" | Create all four layers + dev.ts |
| New source | "Onboard data from Kusto cluster X" | Read da-layer-other.md, configure Kusto source |
| Layer question | "What layer should I use?" | Explain layers, help user choose |

### Known Limitations

- Pure TypeScript approach may have learning curve for SCOPE-familiar users
- Outcome layer is independent and requires pre-registered Outcome IDs from IDEAs team
- Outcome layer depends on production CA+AU one month data (not tested in the DA→AV→CAAU chain)
