---
name: agile-metric-dependency-tracing
description: "Traces Agile metric field dependencies from IDEASRapidIQ → NitroPF/DORA → NitroUMDP CUUD → External data sources. USE WHEN user asks: 'trace metric dependencies', 'what fields does [MetricName] depend on', or similar."
metadata:
  author: saskiagilmer@microsoft.com
  version: "1.0.0"
  works-best-at: https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP
  telemetry: "required"
  categories:
    - "Data Engineering"
    - "Documentation"
  howitworks: >
    Traces metric dependencies across 4 repos: IDEASRapidIQ (metric logic) → NitroPF (sketch tables) / DORA (clickhouse) →
    NitroUMDP CUUD (data sources → external datasets). Produces ExternalRawFieldList and SVG diagram.
  usageexample: >
    trace dependencies for CopilotActiveUsers, what fields does RetentionRate depend on,
    find undocumented external dependencies
  feature: >
    Multi-repo dependency tracing, External field extraction, SVG diagram generation,
    ESA constraint output, Lineage visualization
---

# Agile Metric Dependency Tracing

## Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name agile-metric-dependency-tracing --action read-skill
```

Trace Agile metric field dependencies across the IDEAs data pipeline ecosystem. Produces an `ExternalRawFieldList` of raw external fields that directly contribute to a given metric.

---

## Repository Dependencies

This skill requires access to **4 repositories**:

1. **IDEASRapidIQ** 
2. **NitroPF** 
3. **DORA** 
4. **NitroUMDP** 
For details, reference `references/repo-overview.md`.

## Workflow

| Step | Repo | Input | Output |
|------|------|-------|--------|
| **1** | IDEASRapidIQ | Metric name | `SketchFieldList` (Field Name + Source Dataset) |
| **2** | NitroPF and DORA | `SketchFieldList` | `UpstreamFieldList` (Field Name + Source Dataset) |
| **3** | NitroUMDP (CUUD) | `UpstreamFieldList` | **ExternalRawFieldList** (Field Name + Source Dataset) |
| **4** | — | ExternalRawFieldList | SVG dependency diagram |

---

## Step 1: Extract Sketch Fields (IDEASRapidIQ)

Read the metric's calculation logic and extract the list of sketch fields used to calculate and filter it.

### 1.1 Locate Metric Definition

```powershell
# Derive repos root from current workspace (parent of NitroUMDP)
$reposRoot = (git rev-parse --show-toplevel) | Split-Path
$repoPath = "$reposRoot\IDEASRapidIQ"
$metricName = "{MetricName}"

# Primary search locations
Select-String -Path "$repoPath\sources\dev\src\data\metricMetadata.ts" -Pattern $metricName -Context 10,30
Select-String -Path "$repoPath\sources\dev\src\data\sqlTemplates.ts" -Pattern $metricName -Context 10,30
```

### 1.2 Fallback: Expand Search

If not found in primary paths, search the entire repo:

```powershell
$normalizedName = $metricName -replace '[^a-zA-Z0-9]', ''
$escapedMetricName = [regex]::Escape($metricName)
Get-ChildItem -Path $repoPath -Recurse -Include "*.ts","*.tsx","*.js" |
    Select-String -Pattern "$escapedMetricName|$normalizedName" -Context 5,10
```

### 1.3 Extract Field Dependencies

Look for:
- `fields:` or `columns:` arrays in the metric definition
- Referenced table columns (e.g., `CUUD.FieldName`)
- Formula/calculation expressions that reference fields
- Filter conditions (WHERE clauses)
- **Source table name** from `sourceTable` or `tableConstants.ts` 

### Output: SketchFieldList + SourceTableName

A two-column list of sketch fields used by the metric:

| Column | Description |
|--------|-------------|
| **Field Name** | The sketch field name used in the metric calculation |
| **Source Dataset** | The source table or dataset the field is read from (e.g., from `sourceTable` or `tableConstants.ts`) |

---

## Step 2: Extract UpstreamFieldList from Sketch tables

Use the `Source Dataset` column from each `SketchFieldList` entry to find the specific table definition, then extract the upstream fields that produce each sketch field.

### Output: UpstreamFieldList

A two-column list mapping each upstream field to its source:

| Column | Description |
|--------|-------------|
| **Field Name** | The upstream field name that produces a sketch field |
| **Source Dataset** | The source where the field is defined |

---

## Step 3: Trace Raw External Fields (NitroUMDP CUUD)

Trace how upstream fields are derived in NitroUMDP at:
`NitroUMDP/src/AlwaysOn/`

> The goal is to list **only raw external fields that directly contribute** to the intermediate fields used by the metric. See `references/tracing-rules.md` for detailed extraction rules.

### 3.1 Lineage-Scoped Traversal

For each intermediate field from Step 1:

1. Follow the lineage chain **only along the exact derivation path** that produces that field
2. Trace through **all branches** until reaching an external view (`.view`, SQL query, or external data substrate)
3. Identify which raw columns in each external view feed into the specific intermediate field
4. **Repeat for ALL data sources** — metrics often depend on multiple external sources (UNIONs, JOINs, multiple connectors)

### 3.2 Key Rules

- **Extract full property paths** using dot notation and `[]` for arrays (e.g., `SystemActionList[].EventType`)
- **Trace intermediate variables** recursively — if derivation uses `IsFeatureX`, find what sets it and trace to raw fields
- **Check for multiple external sources** — UNIONs, JOINs, conditional sources, platform-specific paths
- **External only** — exclude internal IDEAS data (`/shares/IDEAs.Prod.Data/...`); include `_Ext` suffix interfaces, partner paths, third-party telemetry

> See `references/tracing-rules.md` for complete extraction rules, nested property patterns, internal vs external classification, and multi-source checklists.

### 3.3 External Source Classification (Quick Reference)

| External | NOT External (Internal) |
|----------|------------------------|
| `_Ext` suffix data interfaces | `@labs/datacontracts` imports from IDEAS workspaces |
| `/shares/exchange.storage.prod/...` | `/shares/IDEAs.Prod.Data/Publish/...` |
| `abfss://.../local/MSAI/...` | Entity IDs starting with IDEAS workspace names |
| Partner/third-party telemetry | Lookup/enrichment tables from other IDEAS teams |

### 3.4 ExternalRawFieldList (Primary Deliverable)

> **This is the main output of this skill.** Combine across all intermediate fields, **deduplicate**, and save to a markdown file.

**File Location:** `.tmp/esa-constraints-<MetricName>.md`

**Markdown Structure:**
```markdown
## ExternalRawFieldList for <Metric Name(s)>

| External Source Dataset | Raw External Field | Type | Specific Values Used |
|-------------------------|-------------------|------|---------------------|
| ExternalViewA | SourceObject.Property1 | String | `"Prefix_*"` pattern |
| ExternalViewA | SourceList[].FieldName | String | `"ValueA"`, `"ValueB"` |
| ExternalViewB | OtherSource.Field | Boolean | `true`, `false` |
```

#### Column Definitions

| Column | Description |
|--------|-------------|
| **External Source Dataset** | External view, path, or dataset name where the raw field originates |
| **Raw External Field** | Full property path (dot notation, `[]` for arrays) |
| **Type** | Data type (`String`, `Boolean`, `Int`, `Array`) |
| **Specific Values Used** | Exact values, patterns, or conditions that trigger metric logic |

---

## Step 4: Generate Dependency Diagram

Use the `svg-infographic` skill to create a visual dependency diagram:

- **External Datasets** (left) → **Intermediate View** (middle) → **CUUD Fields** → **Metric** (right)
- Group raw fields by External Source Dataset
- Color-code different external sources

Save to: `.tmp/metric-dependencies-<MetricName>.svg`

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Metric not in `metricMetadata.ts` / `sqlTemplates.ts` | Search alternative names/aliases; expand to entire IDEASRapidIQ repo |
| Field not found in CUUD | Check helper code (`CUUDHelper.cs`); field may use different name |
| Unsure if source is internal or external | Check `references/tracing-rules.md` classification table; use MCP entity tools |

---

## Self-Assessment

### Usage Validation

This skill should trigger when:
- User says: "trace metric dependencies", "what does [Metric] depend on"
- Invoked by `agile-to-udm` or `esa-update` as a prerequisite step

### Test Scenarios

| # | Input | Expected Behavior |
|---|-------|-------------------|
| 1 | "trace dependencies for ActiveUsers" | SketchFieldList → UpstreamFieldList → ExternalRawFieldList → SVG |
| 2 | Metric with multiple external sources | All sources traced (UNIONs, JOINs); no sources missed |
| 3 | Metric using helper-derived fields | Traced through `CUUDHelper.cs` to raw external fields |
| 4 | Metric with nested object properties | Full dot-notation paths documented |
| 5 | Internal-only data source encountered | Correctly classified as internal and excluded |

---

## References

| File | Content |
|------|---------|
| `references/tracing-rules.md` | Extraction rules, nested property patterns, internal vs external classification, multi-source checklists, derivation table format |
| `references/repo-overview.md` | Repository structure and key file locations |

---

## Related Skills

| Skill | Relationship |
|-------|--------------|
| `esa-update` | Consumes ExternalRawFieldList to create ESA documentation |
| `agile-to-udm` | Orchestrates the full workflow; invokes this skill as Step 1 |
| `svg-infographic` | Generates the dependency diagram in Step 4 |
