# Data Acquisition (DA) Layer Reference

## Overview

The Data Acquisition (DA) layer is responsible for ingesting raw telemetry data from source systems (Kusto, ADLS, etc.) and producing standardized outputs.

---

## Prerequisites

Before creating a DA pipeline, ask user to check the following:

### 1. Data Access & Linked Service

| Source Location | Action Required |
|-----------------|-----------------|
| **ADLS** | Follow [Share data to IDEAS VC](https://eng.ms/docs/experiences-devices/data-platform-growth/ideas/ideas-wiki/data-platform/ideas-onboarding/self-serve-onboarding/data-acquisition/share-data) |
| **External sources** (Kusto, Blob, SQL, etc.) | Create linked service via [Nitro Wizard](https://nitrowizardprod.azurewebsites.net/manage) |

### 2. Privacy Review

- [ ] [1CS privacy review](https://o365trustcompliance.visualstudio.com/Trust/_compliance/product/a57db8b5-d4f2-2383-20c3-deb08f6f37f1/assessments/b8fab5b4-8dc6-c97d-ce36-17ddc07450f5) is **completed or in progress**

> **Important**: New data in IDEAS can only store **at most 28 days** if privacy review is not completed. Start early!

### Supported Data Sources

| Source Type | Linked Service Required | Notes |
|-------------|------------------------|-------|
| ADLS (shared to IDEAS VC) | No | Recommended for ADLS data |
| Existing Nitro Views | No | Consume via `inputTransformers` |
| Kusto (Azure Data Explorer) | Yes | Query-based extraction |
| Azure Blob Storage | Yes | Partial support (no wildcard) |
| ADLS (cannot share to IDEAS) | Yes | Use external linked service |
| SQL Database | Yes | Coming soon |

---

## FIRST ACTION: Interactive Information Gathering

> **Group related questions together.** Non-essential fields are auto-filled with defaults.

---

## Interactive Workflow

### Prompt 1: Pipeline Identity & Source Type

> "Let's create a DA pipeline.
>
> **Pipeline Identity:**
> - Pipeline name? (e.g., `MCSActiveAgents_Raw`)
> - Frequency? `Hour` or `Day` (default: `Hour`)
>
> **Source Type:** (pick one)
> - `ADLS` - ADLS shared to IDEAS VC
> - `Kusto` - Azure Data Explorer cluster
> - `Blob` - Azure Blob Storage
> - `NitroView` - Existing Nitro view"

### Prompt 2: Source Details (based on source type)

> **Note**: User may provide multiple sources of the same type (e.g., 3 Kusto clusters for different regions). Collect details for ALL sources and create separate input groups for each.
>
> **Schema assumption**: All sources are assumed to have the **same schema**. Collect input schema only once.

**If Kusto:**
> "Kusto source details (provide for each source if multiple):
> - Linked service name + version? (e.g., `MyKustoLinkedService`, version `2`)
> - Query expression? (ask me for an example if you're not sure how to write it)
>
> *(Cluster URL and database are stored in the linked service)*
>
> If you have multiple Kusto sources (e.g., different regions), list them all.
>
> **Input schema** (provide once - assumed same for all sources):
> Paste columns in any format."

**If user asks for query example, provide:**
```kql
let ['_startTime'] = datetime('@{pipeline().parameters.windowStart}');
let ['_endTime'] = datetime('@{pipeline().parameters.windowEnd}');
cluster('YourCluster').database('YourDB').YourTableOrFunction
| where Timestamp >= _startTime and Timestamp < _endTime
| where Action != '' and AppType != ''
| project Column1, Column2, ...
```

**If ADLS (shared to IDEAS):**
> "ADLS source details (provide for each source if multiple):
>
> **Required:**
> - **Path format?** (e.g., `/shares/YourTeam/data/%Y/%m/%d/file.ss` or `/shares/YourTeam/data/%Y/%m/%d/%h/data.view`)
>
> **Optional** (say 'no need' to skip, otherwise please provide):
> - **Indicators?** Path(s) to indicator files that signal data readiness (e.g., `/shares/YourTeam/Indicator/%Y/%m/%d/ready_%Y_%m_%d_%h.txt`)
> - **Extractor?** Custom extractor script name if needed (e.g., `MyData_Extractor`)
>
> **If path ends with `.view`:**
> - **View arguments?** Parameters to pass to the view (e.g., `{ "param1": "value1" }`)
>
> If you have multiple ADLS paths, list them all with their indicators/extractors.
>
> **Input schema** (provide once - assumed same for all sources):
> Paste columns in any format."

**ADLS collection rules:**
- Always ask for indicators and extractor - don't skip unless user explicitly says "no need"
- If path format ends with `.view`, always ask for view arguments
- Collect all optional info before proceeding to schema

**If Blob/External ADLS:**
> "External storage details (provide for each source if multiple):
> - Linked service name?
> - Container
> - file path
> - File format? (parquet, csv, tsv, etc.)
> - Is wildcard (i.e. source is a folder containing many files)
>
> If you have multiple sources, list them all.
>
> **Input schema** (provide once - assumed same for all sources):
> Paste columns in any format."

**If NitroView:**
> "Nitro View details (provide for each view if multiple):
> - View name? (e.g., `BizChat_AV_V1`)
>
> If you have multiple views, list them all.
>
> **Input schema** (provide once - assumed same for all sources, or I can look it up from the view definition)."

**Parsing multiple sources:**
When user provides multiple sources, create a separate input group for each. Common patterns:
- Multiple regions (ROW vs EUDB clusters)
- Multiple data partitions (different tables/paths for different workloads)
- Historical vs current data sources

### Prompt 2.5: EUDB Sources (REQUIRED if not provided)

**After collecting ROW sources**, if user hasn't mentioned EUDB sources, always ask:

> "Do you have **EUDB (EU Data Boundary)** sources?
>
> - **Yes** - provide EUDB source details (same format as above, typically with different paths/clusters for EU region)
> - **No** - ROW only for now (EUDB can be added later)
>
> *(EUDB is required for EU compliance. If unsure, check with your data provider.)*"

**EUDB collection rules:**
- Don't skip this question - always ask unless user already provided EUDB sources
- If user says "no", set `dataBoundaries: ["ROW"]` only
- If user provides EUDB sources, set `dataBoundaries: ["ROW", "EUDB"]`

**Common EUDB patterns:**
- ADLS: Replace `prod` with `eudb` in path (e.g., `/shares/exchange.storage.eudb/...`)
- Kusto: Use separate EUDB cluster/linked service
- View arguments: `IsEuropeRegion: true` instead of `false`

### Prompt 3: Output Schema

> "Now for the **output schema** (what the pipeline produces):
>
> - Is output schema the same as input schema? (yes/no)
> - If different, paste your output schema in ANY format.
>
> I'll auto-parse it and infer privacy categories from column names."

**IMPORTANT**: Do NOT assume output schema is the same as input. **Always wait for explicit user confirmation** before proceeding. Only generate the pipeline after user explicitly answers "yes" or provides a different output schema.

**Note**: For DA layer, input and output schemas are often identical (just passing through data). But they can differ if the pipeline transforms, filters columns, or renames fields.

---

### Step 2: Parse User Response

#### Auto-Detect Workspace Name for Owning Team

```typescript
// Extract from workspace path, e.g., "NitroUMDP" or "NitroSURGE"
const owningTeam = path.basename(workspacePath);
```

#### Auto-Parse Schema

Parse schema from **any format** user provides (markdown table, JSON, TypeScript, SQL, simple list, etc.).

**Required info**: column name + type

**Parsing Rules:**
1. Extract column name (required)
2. Extract type (required) - map to: `DateTime`, `string`, `int`, `long`, `bool`, `Guid`
3. Infer privacy category from column name:
   - `TenantId` → `OII`
   - `UserId`, `ObjectId`, `Oid` → `EUPI`
   - `Puid` → `EUPI`
   - Otherwise → `None`
4. Use column name as description if not provided

### Step 2.5: Validate Input and Confirm with User

**IMPORTANT**: After parsing user input, validate and confirm before proceeding.

**Validation checks:**

| Check | Invalid Signs | Action |
|-------|---------------|--------|
| **Path format** | Missing `%Y/%m/%d`, no file extension, typos | Ask user to confirm or correct |
| **Schema format** | Cannot parse columns, missing types, unrecognized format | Show parsed result, ask user to confirm |
| **Indicators** | Path doesn't match data path pattern, missing time placeholders | Ask user to verify |
| **Linked service** | version missing | Ask user to verify on Nitro Wizard |

**Validation prompt template:**

> "I parsed your input. Please confirm this is correct:
>
> **[Show parsed summary - path, schema columns count, indicators, etc.]**
>
> - Looks correct - proceed
> - Something's wrong - let me re-provide
>
> *(If something looks unusual, I'll highlight it)*"

**Example validation issues:**

| Issue | Agent Response |
|-------|----------------|
| Path has no `%Y/%m/%d` | "Path doesn't have date placeholders. Is this intentional? Usually paths include `%Y/%m/%d` for daily data." |
| Schema has "unknown" types | "I couldn't determine the type for columns: X, Y. Please provide the types explicitly." |
| Indicator path differs significantly from data path | "Indicator path seems to point to a different location than data path. Please confirm." |

---

### Step 3: Auto-Generate GDPR Tags

GDPR tags consist of **dataset-level** (same for all) and **field-level** (from schema):

```typescript
// Dataset-level tags (always included)
const DATASET_GDPR_TAGS = [
    'Privacy.DataType.ProductAndServiceUsage',
    'Privacy.Asset.IntermediateEngineering',
];

// Field-level tags (generated from schema privacy categories)
function generateFieldGdprTags(schema: SchemaColumn[]): string[] {
    const tags: string[] = [];
    for (const col of schema) {
        if (col.privacyCategory === 'OII' && col.name.toLowerCase().includes('tenant')) {
            tags.push(`Privacy.Column.TenantId(Column="${col.name}", Format=Privacy.Column.TenantId.AllowedFormat.Guid)`);
        }
        if (col.privacyCategory === 'EUPI' && (col.name.toLowerCase().includes('userid') || col.name.toLowerCase().includes('objectid'))) {
            tags.push(`Privacy.Subject.User.ObjectId(Column="${col.name}", Format=Privacy.Subject.User.ObjectId.AllowedFormat.String)`);
        }
        if (col.privacyCategory === 'EUPI' && col.name.toLowerCase().includes('puid')) {
            tags.push(`Privacy.Subject.User.Puid(Column="${col.name}", Format=Privacy.Subject.User.Puid.AllowedFormat.CommonSchema)`);
        }
    }
    return [...DATASET_GDPR_TAGS, ...tags];
}
```

---

### Step 4: Generate Pipeline with Defaults

Once parsed, generate the pipeline with these **auto-filled defaults**:

**First, get user alias by running:**
```powershell
az account list --query "[?isDefault].user.name" -o tsv
```
Parse output: `youralias@microsoft.com` → use as `devOwner`

| Field | Default Value | Source |
|-------|---------------|--------|
| `devOwner` | User's email from `az account list` | Auto-detected from Azure CLI |
| `owningTeam` | Workspace folder name | Auto-detected |
| `startDate` | 1 week before today | Calculated |
| `delay` | `Duration.fromObject({ hours: 5 })` | Default (Luxon Duration) |
| `dataBoundaries` | `["ROW"]` | Default |
| `clusteredBy` | `["TenantId"]` or first OII column | From schema |
| `expiryTimeInDays` | `540` | Default |
| `export` | `true` | Default |
| `monitorStartDate` | 1 month from today | Calculated |
| `sla` | `Duration.fromObject({ days: 1, hours: 10 })` | Default (Luxon Duration) |
| `privacyReviewAssessmentLink` | Placeholder | Needs user input later |
| `gdprTags` | Auto-generated | From schema analysis |

> **IMPORTANT - Duration Type**: Use `Duration` from **`luxon`** package, NOT `duration` from `@nitro/nitro`!
> 
> ```typescript
> // CORRECT - Luxon Duration (works!)
> import { Duration } from "luxon";
> delay: Duration.fromObject({ hours: 5 }),
> sla: Duration.fromObject({ days: 1, hours: 10 }),
> 
> // WRONG - Nitro duration (will fail with "timeString.trim is not a function")
> import { duration } from "@nitro/nitro";
> delay: duration.fromHours(5),  // FAILS!
> 
> // Alternative - String format (also works)
> delay: "0.05:00:00",  // format: "days.hours:minutes:seconds"
> sla: "1.10:00:00",
> ```

---

### Step 5: Ask User to Fill Required Info

After generating, prompt user to fill in required fields:

> "Pipeline generated!
>
> **Auto-filled:**
> - `devOwner`: `[user's email from az account list]`
>
> **Please fill in:**
> - [ ] `privacyReviewAssessmentLink` - 1CS privacy review link (optional but recommended)
>
> **Verify defaults:**
> - [ ] `startDate` - verify it's correct
> - [ ] `dataBoundaries` - add `EUDB` if needed
> - [ ] Review `GDPR_TAGS` and `transform` logic
>
> **Reply 'done' when ready, and I'll validate before testing."

---

### Step 5.5: Validate User-Filled Info

**After user confirms they're ready**, perform these validations:

#### 1. Check devOwner (only if placeholder)

Only validate if `devOwner` still contains placeholder value like `yourAlias@microsoft.com` or `alias@microsoft.com`:

- If placeholder detected → Block and ask user to update
- If real email → Pass (was auto-filled correctly)

#### 2. Validate Privacy Review Link (non-blocking)

If user provided a privacy review link, validate it using the ADO skill:

1. **Extract work item ID** from the link (e.g., `https://o365trustcompliance.visualstudio.com/.../assessments/b8fab5b4-...`)
2. **Check if the ADO item exists** using `azure-devops` skill
3. **Verify the assessment is related** to this data pipeline
4. **Check completion status** - warn if not completed (data retention limited to 28 days)

**Validation success prompt:**
> "Validation complete:
> - devOwner: auto-filled correctly
> - Privacy review link: exists, status: [In Progress/Completed]
>
> **Ready to test?** Reply 'yes' to deploy to test ADF."

**Validation with warnings prompt (non-blocking):**
> "Validation complete with warnings:
> - devOwner: auto-filled correctly
> - Privacy review link: [not provided / invalid / not found]
>   - *Reminder: Data retention is limited to 28 days without completed privacy review*
>   - *You can still test, but please complete this before PR submission*
>
> **Ready to test?** Reply 'yes' to deploy to test ADF."

**Validation failure prompt (blocking - only for placeholder devOwner):**
> "Validation failed:
> - devOwner: still has placeholder value (`yourAlias@microsoft.com`)
>   - Please update with your actual email
>
> Fix the devOwner field and reply 'done' to re-validate."

> **Note:** Only placeholder `devOwner` blocks testing. Privacy review issues are warnings only.

---

### Step 6: Ask User to Test (MANDATORY)

**CRITICAL**: After generating the pipeline, ALWAYS ask the user if they want to test:

> "Pipeline generated! **Would you like to test it now?**
>
> Testing will:
> 1. Deploy to a test ADF
> 2. Run the pipeline with sample data
> 3. Verify the output
>
> Reply 'yes' to proceed, or 'no' to skip."

**If user says YES:**
**Follow the nitro-test workflow** (see [nitro-test skill](../../nitro-test/SKILL.md)) Tips: you don't need to generated dev.ts, test the code generated instead because it has code snippet to trigger test.

## Key Responsibilities

| Responsibility | Description |
|----------------|-------------|
| **Source Connection** | Connect to data sources (Azure Data Explorer/Kusto, ADLS, etc.) |
| **Data Boundaries** | Handle ROW (Rest of World) and EUDB (EU Data Boundary) compliance |
| **Data Quality** | Filter invalid/malformed records via transform |

---

## File Structure

```
src/AlwaysOn/configs/{ProductName}/DataAcquisition/
└── {PipelineName}.ts    # All-in-one: config, schema, transform, builder
```

**Examples:**
- `src/AlwaysOn/configs/BizChat/DataAcquisition/BizChat_Raw.ts`
- `src/AlwaysOn/configs/CopilotChat/DataAcquisition/CopilotChat_Raw.ts`
- `src/AlwaysOn/configs/Teams/DataAcquisition/Teams_Telemetry_Raw.ts`

---

## Complete Implementation Template

**Template file:** [templates/da-pipeline-template.md](../templates/da-pipeline-template.md)

Contains templates for each source type:
- **Kusto** - Azure Data Explorer
- **ADLS** - Azure Data Lake Store (shared to IDEAS VC)
- **Blob** - Azure Blob Storage
- **NitroView** - Existing Nitro views (InputTransformer)

Copy the appropriate template and replace the TODO placeholders.

---

## Source Type Reference

Read `DataAcquisitionParameter.ts` for detailed param.

## Privacy Reference

### GDPR Tags

| Tag | Usage |
|-----|-------|
| `Privacy.Column.TenantId(Column="X", Format=...Guid)` | Tenant identifier columns |
| `Privacy.Subject.User.ObjectId(Column="X", Format=...String)` | User object ID columns |
| `Privacy.Subject.User.Puid(Column="X", Format=...CommonSchema)` | User PUID columns |
| `Privacy.DataType.ProductAndServiceUsage` | Usage telemetry |
| `Privacy.Asset.IntermediateEngineering` | Intermediate data |

### Privacy Categories

| Category | Description |
|----------|-------------|
| `None` | Non-sensitive data |
| `OII` | Organization Identifiable Information |
| `EUPI` | End User Pseudonymous Identifier |
| `EUII` | End User Identifiable Information |

---

## Transform Patterns

### Union Multiple Input Groups

```typescript
transform: (ctx, query) => {
    const groupNames = DataBoundary_InputGroups.ROW.map((g) => g.name);
    const [first, ...rest] = groupNames;
    let output = ctx.getInputGroup(first);
    for (const name of rest) {
        output = output.union(ctx.getInputGroup(name), "all");
    }
    ctx.setOutputGroup("OutputAlias", output);
},
```

---

## Testing DA Pipelines

> **MANDATORY**: After generating a pipeline, always ask user if they want to test!

### Quick Test Command

```powershell
cd sources/dev/NitroUMDP

# Build the pipeline
yarn compile
yarn package

# Run test deployment
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{PipelineName}/{PipelineName}.ts
```

### Full E2E Testing Workflow

For comprehensive testing with validation, follow the **[nitro-test skill](../../nitro-test/SKILL.md)**:

1. Read `.github/skills/nitro-test/SKILL.md`
2. Send telemetry for reading the skill
3. Verify MCP server is running (`mcp_alwayson-mcp_list_test_adfs`)
4. Deploy to test ADF
5. Monitor pipeline status (`mcp_alwayson-mcp_get_adf_pipeline_status`)
6. Verify output data

### Test ADF Quota Management

| Tool | Purpose |
|------|---------|
| `mcp_alwayson-mcp_list_test_adfs` | List your test ADFs |
| `mcp_alwayson-mcp_delete_test_adfs` | Delete old test ADFs (confirm with user first!) |
| `mcp_alwayson-mcp_get_adf_pipeline_status` | Check pipeline run status |

---

## Common Mistakes to Avoid

| Wrong | Correct |
|---------|-----------|
| Repeating schema in multiple places | Define `OUTPUT_SCHEMA` once, reuse |
| Hardcoding cluster names | Use configuration objects |
| Missing `as const` on linkedService | Add `as const` for type safety |
| Empty `dataBoundaries` array | Always specify at least one boundary |
| Missing GDPR tags | Always include appropriate privacy tags |
| Using `duration.fromHours()` from `@nitro/nitro` | Use `Duration.fromObject()` from `luxon` |
| `dataSource: "O365"` without `as const` | Use `dataSource: "O365" as const` for literal type |
| Custom entity names like `"AgentMngmt"` | Use valid entities: `"User"`, `"Tenant"`, `"Application"`, etc. |

---

## Next Steps

After DA layer is complete:
1. Verify output schema matches AV layer expectations
2. Create AV layer pipeline - see [av-layer.md](av-layer.md)
