# Agile Metric Tracing Reference

Detailed rules and patterns for the `agile-metric-dependency-tracing` skill.

---

## Multi-Source Patterns

Metrics often depend on data from **MULTIPLE external sources**. Do NOT stop after finding one external dataset.

| Pattern | Example | What to Look For |
|---------|---------|------------------|
| **UNION of sources** | `SELECT * FROM SourceA UNION ALL SELECT * FROM SourceB` | Each source in the UNION |
| **JOIN enrichment** | `MainSource LEFT JOIN EnrichmentSource` | Both the main and enrichment sources |
| **Multiple connectors** | `query.read(connector1)` + `query.read(connector2)` | Each connector's external source |
| **Conditional sources** | `IF condition THEN SourceA ELSE SourceB` | Both conditional branches |
| **Platform-specific** | Different sources for ROW vs EUDB, Web vs Mobile | All platform variants |

### Multi-Source Checklist

- [ ] Check all `query.read()` calls in the view definition
- [ ] Look for `UNION`, `UNION ALL`, `OUTER UNION` statements
- [ ] Identify all `JOIN` operations (LEFT, RIGHT, INNER, OUTER)
- [ ] Check for platform-specific data paths (ROW/EUDB/GCCM)
- [ ] Trace all imported connectors to their external sources
- [ ] Verify if different endpoints use different data sources

---

## Raw External Field Extraction Rules

A raw external field may be included **ONLY IF ALL** conditions are true:

| Rule | Requirement |
|------|-------------|
| **a.** | The raw field appears **in the SELECT projection** of the external view |
| **b.** | The raw field is **actually referenced** in the lineage path producing the intermediate field |
| **c.** | The raw field **directly contributes** to the intermediate field via: direct column reference, nested property reference, or expression that consumes the raw field (before aliasing) |
| **d.** | If the expression contains `AS`, extract the **source column**, not the alias |
| **e.** | If multiple columns contribute to the intermediate field, include each contributing raw field |
| **f.** | **Do NOT include** fields that appear in the external view but do NOT participate in the lineage path for this specific metric |
| **g.** | **Scope to the metric's source table only** — Only trace fields from the table identified in the field's `Source Dataset`. Dimensions and fields with the same name may exist in unrelated tables; matching by name alone will produce false positives |

---

## Nested Properties and Array Access Patterns

External data often contains nested objects and arrays. Extract the **full property path**:

| Pattern | Example | How to Document |
|---------|---------|-----------------|
| Nested object property | `ProductInformation.ProductEntryPoint` | `ProductInformation.ProductEntryPoint` (full dot path) |
| Array element property | `SystemActionList[].EventType` | `SystemActionList[].EventType` |
| Deeply nested | `Actions[].Details.ActionName` | Full path with `[]` for array access |

### Extraction Rules:
1. Always use **dot notation** for nested object access
2. Use `[]` to indicate array element access
3. Continue the path after `[]` if accessing a property within array elements
4. Document the **complete path from the root field** to the leaf property used

---

## Intermediate Variable Tracing

If a derivation logic references an intermediate variable (e.g., `IsFeatureEnabled`, `ActionType`), you MUST trace that variable back to its raw external source fields. Do NOT stop at the intermediate variable.

```
IF derivation logic uses an intermediate variable (e.g., IsFeatureX, ActionType)
   THEN trace that variable → find its derivation logic → extract its raw source fields
   CONTINUE until you reach raw external fields from the source data
```

| Pattern | Example | Action |
|---------|---------|--------|
| Boolean flag variables | `IsFeatureX`, `HasPropertyY` | Trace to the condition that sets true/false |
| Derived type variables | `ActionType`, `CategoryName` | Trace to the switch/case logic that assigns values |
| Aggregated variables | `TotalCount`, `CombinedScore` | Trace to all contributing raw fields |
| Helper-generated fields | Fields from `*Helper.cs` files | Read helper code to find raw source fields |

### Helper-Generated Fields

Trace any fields created in helper code (e.g., `CUUDHelper.cs`) back to their raw external sources:

| Helper Field Pattern | What to Look For |
|---------------------|------------------|
| Boolean flags (`IsX`, `HasY`) | `ScopeField.Create(...)` definitions, conditional checks for specific values |
| Action type fields | Switch/case expressions, enum mappings |
| Derived metadata | Helper methods that extract/transform raw fields |

---

## Internal vs External Source Classification

We only care about data from **outside the IDEAS ecosystem**.

| Indicator | Example | Classification |
|-----------|---------|----------------|
| Imported via `@labs/datacontracts` from IDEAS workspace | `PLSDigitalAnalyticsContracts` | **Internal** |
| Entity ID starts with an IDEAS workspace name | `PLSDigitalAnalytics/ROW/...` | **Internal** |
| Data path under `/shares/IDEAs.Prod.Data/Publish/...` | Any workspace published data | **Internal** |
| Lookup/enrichment table from another IDEAS team | Campaign metadata, dimension mappings | **Internal** |
| Data interface name ends with `_Ext` suffix | `BizChatHourly_Ext`, `CopilotUsage_Ext` | **External** |
| Path under `/shares/exchange.storage.prod/...` | Exchange telemetry streams | **External** |
| Path under `abfss://.../local/MSAI/...` | MSAI partner data | **External** |
| Sydney/Copilot service telemetry (CUD) | `CopilotUsageView`, `CopilotTurn` | **External** |
| Third-party or partner telemetry | Office client events, Teams telemetry | **External** |

### How to verify if a source is external:

1. **Check the import**: If it comes from `@labs/datacontracts` → trace to the workspace
2. **Use MCP tools**: Call `get_upstream_assets` to trace the data lineage
3. **Check for `_Ext` suffix**: Data interfaces ending in `_Ext` typically wrap external sources
4. **Look for external path patterns**: `/shares/exchange.storage.prod/`, `abfss://`, partner-specific paths

When uncertain, trace lineage using AlwaysOn MCP entity tools. If the ultimate source is within the IDEAS ecosystem, it is **internal** and should be disregarded.

---

## CUUD Config Patterns

```typescript
// Pattern 1: Direct external view reference
const externalView = view("/shares/EXTERNAL/ViewName");

// Pattern 2: Field transformation
{
  fieldName: source.externalField.transform(...)
}

// Pattern 3: Derived field
{
  derivedField: source.field1 + source.field2
}
```

### Key CUUD Config Locations

| Config Type | Path | Purpose |
|-------------|------|---------|
| Cohort CUUD | `configs/CUUD/cohortcuud/` | Cohort-based user data |
| Transform configs | `configs/CUUD/Transforms/` | Field transformations |
| MetaConfigs | `configs/CUUD/*_MetaConfig.json` | Schema definitions |
| Helper code | `src/AlwaysOn/CUUDHelper.cs` | Derived field logic |

---

## Derivation Table Format

When documenting field traces in Step 3, use this table format:

| CUUD Column | Raw CUD Source Field(s) | Specific Field/Value(s) | Derivation Logic |
|-------------|------------------------|-------------------------|------------------|
| (intermediate field) | (full property path) | (exact values/patterns) | (transformation logic) |

### Column Definitions

| Column | Description | Example |
|--------|-------------|---------|
| **CUUD Column** | The intermediate field in CUUD that the metric depends on | `DerivedColumn` |
| **Raw CUD Source Field(s)** | Full property path using dot notation / `[]` for arrays | `SourceList[].FieldName` |
| **Specific Field/Value(s)** | Exact values, patterns, or types that trigger derivation | `"ValueA"`, `"Prefix_*"` |
| **Derivation Logic** | Transformation/conditional logic applied | `IF EventType IN (...) THEN true` |

When a CUUD column depends on an intermediate variable, use `←` notation:
`IntermediateVar` ← `SourceList[].Property`
