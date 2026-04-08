---
name: agile-to-udm
description: >
  END-TO-END orchestrator that combines multiple skills into a single workflow: traces Agile
  metric dependencies, documents ESA, analyzes dimensions, creates ADO work items, and invokes
  dimension creation. This is the FULL PIPELINE skill — NOT just tracing (use
  agile-metric-dependency-tracing for tracing only). USE WHEN user says: 'convert Agile metric
  to UDM', 'make Agile metric adhere to unified data model', 'full UDM onboarding for metric',
  'end-to-end metric onboarding', or wants the COMPLETE workflow from Agile metric analysis
  through dimension creation. Make sure to use this skill whenever the user wants the full
  workflow, not just one step.
metadata:
  author: saskiagilmer@microsoft.com
  version: "1.0.1"
  works-best-at: https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP
  telemetry: "required"
  categories:
    - "Data Engineering"
    - "Documentation"
  howitworks: >
    Traces Agile metric dependencies across 4 repos (IDEASRapidIQ, DORA, NitroUMDP, IDEAsComSchema),
    documents external fields in ESA, analyzes which fields should become UDM dimensions
    to adhere to unified data model architecture, creates ADO work items with draft CSV mappings,
    and optionally invokes dimension creation.
  usageexample: >
    convert CopilotActiveUsers to UDM, make BizChatRetention adhere to unified data model,
    full UDM onboarding for RetentionRate, onboard ActiveUsers metric to UDM
  feature: >
    Multi-repo dependency tracing, ESA documentation, Dimension analysis,
    ADO work item creation, Draft CSV generation, UDM architecture compliance
---

# Agile to UDM Metric Onboarding

## Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name agile-to-udm --action read-skill
```

Orchestrates the complete workflow to convert an Agile metric to adhere to unified data model architecture with proper ESA documentation and dimensions.

---

## Prerequisites

- All 4 repositories cloned locally (IDEASRapidIQ, DORA, NitroUMDP, IDEAsComSchema)

---

## Workflow

| Step | Action | Skill Invoked | Output |
|------|--------|---------------|--------|
| 1 | Trace metric dependencies | `agile-metric-dependency-tracing` | ExternalRawFieldList + SVG diagram |
| 2 | Document in ESA | `esa-update` | Updated ESA markdown + JSON schema |
| 3 | Analyze UDM dimensions + propagation scope | (this skill) | Recommended dimensions + propagation paths |
| 4 | Create ADO work items | `azure-devops` | Work items with draft CSV + propagation scope |
| 5 | User confirmation + dimension creation | `udm-dimension-creation` | Dimension CSV, ScopeConnector, SND config |
| 6 | Propagate dimensions through pipeline | `udm-dimension-propagation` | Pipeline SND configs + Outcome MetaConfigs |

---

## Step 1: Trace Metric Dependencies

> **Invoke the `agile-metric-dependency-tracing` skill**

**Input**: Agile metric name (e.g., "CopilotActiveUsers", "BizChatRetention")

**Actions**:
1. Read `.github/skills/agile-metric-dependency-tracing/SKILL.md`
2. Send telemetry for `agile-metric-dependency-tracing`
3. Execute the full tracing workflow (IDEASRapidIQ -> DORA -> CUUD -> external sources)
4. Generate ExternalRawFieldList table and SVG dependency diagram

**Output**:
- `ExternalRawFieldList` table with all external dependencies
- SVG diagram saved to `.tmp/metric-dependencies-<MetricName>.svg`

---

## Step 2: Document in ESA

> **Invoke the `esa-update` skill** for each external source dataset

**Input**: ExternalRawFieldList from Step 1

**Actions**: For each unique External Source Dataset:

1. Group all raw fields by External Source Dataset
2. Read `.github/skills/esa-update/SKILL.md` and send telemetry
3. Document field type, expected values, specific constraints, consuming CUUD columns
4. Create/update ESA markdown and JSON schema

**Output**: Updated ESA documentation as necessary for each external source:
- **ESA file URL**: ADO link to the ESA markdown file in IDEAsComSchema — on the PR branch if changes were made, or on `master` if no changes were needed

---

## Step 3: Analyze UDM Dimensions

Identify which dimensions should be added to adhere to unified data model architecture.

### Dimension Analysis Criteria

| Criteria | Question | Example |
|----------|----------|---------|
| **Cardinality** | Is the field low-cardinality (< 1000 values)? | ProductCategory, Platform |
| **Business Value** | Does slicing by this field provide business insight? | Region, SKU, EntryPoint |
| **Standardization** | Is this field used across multiple metrics? | TenantSize, Industry |
| **Existing Dimension** | Does a standard dimension already exist? | Check DefaultSNDConfigResources.ts |

### Source Values and the Raw Column

| Column Name | Required | Description |
|--------|----------|-------------|
| `Raw{DimensionName}` | **Optional** | The raw source value that maps to this dimension value |
| `{DimensionName}` | **Yes** | The resolved/friendly dimension value as it appears in SND data |
| `{DimensionName}Key` | **Yes** | MurmurHash3 long key computed from this dimension value |

**When to include the Raw column:**
- The raw source values are known and meaningful (e.g., a product code that maps to a friendly name)
- There is a known mapping between source values and dimension values

**When to omit the Raw column:**
- The raw inputs are not readily discoverable from code, such as when the mapping is performed by a DLL call.

### Check for Existing Dimensions

1. **Code search** — use `grep_search` for `IDEAS.*Key` in `AlwaysOn/labs/alwayson/src/snd/DefaultSNDConfigResources.ts`
2. **Entity catalog** — use `activate_entity_management_tools` then search for `DimMap_{Name}` entities to verify deployed dimensions

**Output**: List of recommended dimensions with name, source field mapping, and CSV requirements.

### Determine Propagation Scope

For each recommended dimension, determine **where it enters the pipeline** and **how far downstream** it should propagate.

1. **Find the entry point** — use `activate_entity_management_tools` to find which `_Ext` data interface first carries the raw field (e.g., `BizChatHourly_Ext`)
2. **Trace downstream** — read the `data-onboarding` skill's pipeline layer reference to identify which assets (AV, CAAU, SND, Outcome) must be propagated to
3. **Record the propagation scope** for each dimension:

| Dimension | Entry Point (_Ext) | Target (Outcome) |
|-----------|-------------------|-------------------|---------------|
| ProductCategory | `BizChatHourly_Ext` | `CopilotChat Outcome` |
| EntryPoint | `CopilotUsage_Ext` | `CopilotUsage Outcome` |

> **Why this matters**: `udm-dimension-propagation` needs to know exactly which pipeline assets to update. Without a clear scope, dimensions may be propagated too far (unnecessary work) or not far enough (broken pipeline).

---

## Step 4: Create ADO Work Items

> **Invoke the `azure-devops` skill**

For each recommended dimension (excluding existing ones):

1. **Create work item** with title `Dimension_{DimensionName}`, tags `UDM`, `Dimension`, `{MetricName}`
2. **Generate draft CSV** from code-discovered values (see template below)
3. **Attach CSV** to work item with `[DRAFT]` prefix

### CSV Generation Rules

| Rule | Description |
|------|-------------|
| **Required columns** | `{Name}` (resolved dimension value), `{Name}Key` (MurmurHash3 long) |
| **Optional column** | `Raw{Name}`: include only when raw source values are known (see Step 3) |
| **Keys** | Use `mcp_alwayson-mcp_get_dimension_long_key` to compute keys from dimension values |
| **Unknown row** | Always include `Unknown,-1` or `Unknown,Unknown,-1` as the last row |
| **Incomplete** | Only includes values found in code - not exhaustive |
| **Review Required** | PMs must review and add missing values before dimension creation |

Use the `mcp_alwayson-mcp_get_dimension_long_key` tool to compute MurmurHash3 keys from friendly names.

### ADO Work Item Description Template
Use [references/ado-dimension-workitem.md](references/ado-dimension-workitem.md).
---

## Step 5: User Confirmation

**STOP and ask user before proceeding to dimension creation:**

Present the summary table and these options:

| Option | When to Use |
|--------|-------------|
| **Wait for PM review** | Stop here; dimensions created later via `udm-dimension-creation` after CSVs are approved |
| **Start now (use draft CSV)** | Begin dimension creation with current draft values (may need updates later) |
| **Start with [DimensionName]** | Begin dimension creation for a specific dimension only |

If user confirms, invoke `udm-dimension-creation` skill for each selected dimension.

---

## Step 6: Propagate Dimensions Through Pipeline

> **Invoke the `udm-dimension-propagation` skill**

After dimension creation (Step 5) is complete and tested:

1. Read `.github/skills/udm-dimension-propagation/SKILL.md` and send telemetry
2. For each dimension, use the **propagation scope** from Step 3 to determine which pipeline assets to update
3. Propagate from the entry point `_Ext` entity through to the target Outcome

**Input per dimension**:

| Field | Source |
|-------|--------|
| Dimension name + key column | From Step 5 (created dimension) |
| Entry point | From Step 3 propagation scope table |
| Target outcome | From Step 3 propagation scope table |

**Example**:
- Dimension: `ProductCategory`
- Entry: `BizChatHourly_Ext`
- Target: `CopilotChat Outcome`
- Action: Propagate `ProductCategoryKey` through BizChat AV -> CAAU -> SND -> Outcome configs

---

## Session State Tracking

Use `.tmp/agile-to-udm-{MetricName}.md` to track progress across sessions:

```markdown
# Agile to UDM: {MetricName}

## Status
- [ ] Step 1: Trace dependencies
- [ ] Step 2: Document in ESA
- [ ] Step 3: Analyze dimensions
- [ ] Step 4: Create ADO work items (with draft CSVs)
- [ ] Step 4b: PM Review of CSVs (external step)
- [ ] Step 5: User confirmation + dimension creation
- [ ] Step 6: Propagate dimensions through pipeline

## Artifacts
- ExternalRawFieldList: .tmp/external-fields-{MetricName}.md
- SVG Diagram: .tmp/metric-dependencies-{MetricName}.svg
- Dimension Analysis: .tmp/dimension-analysis-{MetricName}.md

## ESA References
| External source | ESA File URL |
|-----------------|--------------|

## ADO Work Items
| Dimension | ADO ID | CSV Status | PM Reviewed | Propagation Scope |
|-----------|--------|------------|-------------|-------------------|
```

---

## Related Skills

| Skill | Used In Step | Purpose |
|-------|--------------|---------|
| `agile-metric-dependency-tracing` | Step 1 | Trace external dependencies |
| `esa-update` | Step 2 | Document field constraints |
| `data-onboarding` | Step 3 | Understand pipeline layers for propagation scope |
| `azure-devops` | Step 4 | Create ADO work items |
| `udm-dimension-creation` | Step 5 | Create dimension files |
| `udm-dimension-propagation` | Step 6 | Propagate dimensions through pipeline |
| `svg-infographic` | Step 1 | Generate dependency diagram |

---

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "convert Agile metric to UDM"
- "make [MetricName] adhere to unified data model"
- "full UDM onboarding for [MetricName]"
- "trace and create dimensions for [MetricName]"
- "onboard [MetricName] metric to UDM"

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Full workflow | "Convert CopilotActiveUsers to adhere to unified data model" | Trace deps -> ESA -> dimensions -> ADO -> confirm |
| Partial (trace only) | "Trace dependencies for RetentionRate" | Should use `agile-metric-dependency-tracing` directly, not this skill |
| Resume session | "Continue UDM onboarding for BizChat" | Read `.tmp/agile-to-udm-BizChat.md`, resume from first unchecked step |
| Skip ESA | "Create dimensions for ActiveUsers, ESA already done" | Skip Step 2, proceed from Step 3 |

### Known Limitations

- Requires all 4 repositories cloned locally
- ESA updates require IDEAsComSchema repo access
- Dimension creation is sequential (one at a time)
- Pipeline propagation is a separate Phase 2 workflow (use `udm-dimension-propagation`)
