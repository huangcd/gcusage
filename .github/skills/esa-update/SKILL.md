---
name: esa-update
description: >
  Update or create Event Schema Agreement (ESA) documentation files in the IDEAsComSchema
  repository. This is NOT for tracing metric dependencies (use agile-metric-dependency-tracing
  for that). This skill specifically writes and updates ESA markdown and JSON schema files.
  USE WHEN user asks: 'update ESA', 'create ESA', 'ESA documentation', 'Event Schema Agreement',
  'add fields to ESA', or to continue an ESA update from a constraints file. Make sure to use
  this skill whenever the user mentions ESA, Event Schema Agreement, or IDEAsComSchema
  documentation updates.
metadata:
  author: saskiagilmer@microsoft.com
  version: "1.0.1"
  works-best-at: https://o365exchange.visualstudio.com/O365%20Core/_git/IDEAsComSchema
  telemetry: "required"
  categories:
    - "Data Engineering"
    - "Documentation"
  howitworks: >
    Reads a constraints file (`.tmp/esa-constraints-<feature>.md`) produced by
    `agile-metric-dependency-tracing` or `agile-to-udm`, then creates or updates ESA documentation
    in the IDEAsComSchema repository.
  usageexample: >
    update ESA for CopilotActiveUsers metric, create ESA for BizChat feature,
    continue ESA update from constraints file
  feature: >
    Metric dependency tracing, ESA markdown generation, JSON schema updates,
    Constraint documentation, Privacy assessment integration
---

# ESA Update Skill

## Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name esa-update --action read-skill
```

Update or create Event Schema Agreement (ESA) documentation in the IDEAsComSchema repository. This skill expects a **markdown constraints file** (`.tmp/esa-constraints-<feature>.md`) as input, produced by the `agile-metric-dependency-tracing` skill.

---

## Prerequisite: Constraints File

> **This skill does NOT run dependency tracing.** If no constraints file exists, tell the user to run `agile-metric-dependency-tracing` first.

| Condition | Action |
|-----------|--------|
| No `.tmp/esa-constraints-*.md` file exists | Stop — user must run dependency tracing first |
| Constraints file exists | Proceed with Step 0 |
| User provides constraints directly | Skip to Step 1 |

---

## Workflow

### Repository

| Repo | Key Path | Clone |
|------|----------|-------|
| **IDEAsComSchema** | `/sources/dev/Blackstone` (`.md` = docs, `.json` = schemas) | `git clone https://o365exchange.visualstudio.com/O365%20Core/_git/IDEAsComSchema` |

### Step 0: Read Constraints from File

```powershell
$nitroRoot = git rev-parse --show-toplevel
$constraintsFile = "$nitroRoot\.tmp\esa-constraints-<feature>.md"
Get-Content $constraintsFile
```

### Step 1: Read Official ESA Guidelines

> **CRITICAL**: Before creating or editing ESA files, read the official documentation:
>
> 1. **ESA Template**: `Blackstone/Definitions/EventSourceAgreements/EventSourceAgreement_Template.md`
> 2. **ESA Dos and Don'ts**: `Blackstone/Definitions/EventSourceAgreements/EventSourceAgreement_DosAndDonts.md`
>
> Also read the skill files:
> - `templates/esa-template.md` (ESA markdown template)
> - `templates/json-schema-template.md` (JSON schema template)
> - `references/esa-guidelines.md` (Dos/Don'ts, file locations, pre-checks)

### Step 2: Check for Existing ESA

**ALWAYS check before creating new files.**

```powershell
$reposRoot = (git rev-parse --show-toplevel) | Split-Path
$schemaRepoPath = "$reposRoot\IDEAsComSchema"
$agreementsPath = "$schemaRepoPath\sources\dev\Blackstone\Definitions\EventSourceAgreements\Agreements"
$schemasPath = "$schemaRepoPath\sources\dev\Blackstone\Definitions\Schemas"
$datasetName = "{ExternalSourceDatasetName}"

Get-ChildItem -Path $agreementsPath -Filter "*.md" | Where-Object { $_.Name -match $datasetName }
Get-ChildItem -Path $schemasPath -Filter "*.json" | Where-Object { $_.Name -match $datasetName }
```

| ESA Exists? | Schema Exists? | Action |
|-------------|----------------|--------|
| Yes | Yes | Edit existing files to add new fields/values |
| Yes | No | Edit existing ESA, create new schema |
| No | Yes | Create new ESA, edit existing schema |
| No | No | Create both new ESA and schema |

#### ESA Update Checklist

Check ALL relevant files — ESAs span multiple files:

| File Type | Location | What to Update |
|-----------|----------|----------------|
| ESA Markdown | `Agreements/*.md` | Event descriptions, field definitions, derivation logic |
| JSON Schema | `Schemas/*.json` | Field types, constraints, `oneOf` values |
| Referenced schemas | Check `typeRef` in parent schemas | Nested object schemas |

### Step 3: Extract 1CS Privacy Assessment

Search for `privacyReviewAssessmentLink` in CUUD MetaConfig files for each external datasource:

```powershell
$nitroRoot = git rev-parse --show-toplevel
$cuudPath = "$nitroRoot\sources\dev\NitroUMDP\src\AlwaysOn\configs"

Get-ChildItem -Path $cuudPath -Recurse -Include "*_MetaConfig.json" |
    ForEach-Object {
        $content = Get-Content $_.FullName -Raw | ConvertFrom-Json
        if ($content.properties.privacyReviewAssessmentLink) {
            Write-Host "$($_.Name): $($content.properties.privacyReviewAssessmentLink)"
        }
    }
```

Include the 1CS assessment link in the ESA **Privacy Considerations** section.

### Step 4: Map Constraints to ESA Structure

Transform External Source Constraints into ESA documentation. See `references/esa-examples.md` for detailed examples.

#### ExternalRawFieldList → ESA Mapping

| ExternalRawFieldList Column | Maps To |
|-----------------------------|---------|
| External Source Dataset | `### <Dataset>` header in ESA |
| Raw External Field | `#### Field: \`<path>\`` |
| Type | `type` property in JSON schema |
| Specific Values Used | `constraints.oneOf` in JSON schema + Filter Clauses in ESA |

#### ESA Markdown Rules

> **Think like a Kusto query**: Filter Clauses = `where` (find events), Additional Requirements = `project` (expected values).
> **Don't** copy-paste schema fields or include specific metrics/reports (they change dynamically).

| ESA Section | Source | Key Rules |
|-------------|--------|-----------|
| **Id** | Leave blank | Blackstone Eng generates GUID |
| **Registration** | Use `TBD` if unknown | Partner team fills in later |
| **Source Repositories** | Original telemetry repos | Use `Unknown` if not known — NOT processing pipelines |
| **Reference Glossary** | Domain terms used in doc | Keep concise; only terms used |
| **Telemetry to be Emitted** | External Source Constraints | **Primary update target** — see mapping below |
| **Event Sink** | Connector file paths | **MANDATORY** — include ROW, EUDB, NonOPG paths |
| **Privacy** | 1CS assessment | Must include link + primary/secondary designation |
| **Change Management** | DLs only | Always include: `udpsrcannc@microsoft.com`, `cia_o365@microsoft.com` |
| **Stakeholders Sign-Off** | All parties | Explicit "Yes" + date required |

#### Mapping to "Telemetry to be Emitted"

For each row in the markdown table → 

1. See if it can fit in any existing ESA sub-sections 

2. If not, create these :

> **Event Definition Table**: Friendly Name, Source Repo, Event Type, Conditions, Required Schemas
> **Filter Clauses**: Which field values identify the events (e.g., `EventType must be one of: ...`)
> **Additional Requirements**: Patterns, nullability, type requirements

#### JSON Schema Mapping

| Constraint Property | JSON Schema Location |
|---------------------|---------------------|
| `Specific Values Used` (as list) | `constraints.oneOf` array |
| `Specific Values Used` (as pattern) | `constraints.pattern` (regex) |
| `Type` | `type` property |
| `required` | `required` property |

#### Event Sink Paths (MANDATORY)

The Event Sink section **MUST** include physical data paths from connector files:

1. **Locate connector**: Search `NitroUMDP/src/AlwaysOn` for connector files by external source name
2. **Extract paths**: Search for `/shares/`, `abfss://`, `cosmos://` patterns
3. **Document ALL variants**: ROW, ROW NonOPG, EUDB, EUDB NonOPG

| Required Path Types | Description |
|---------------------|-------------|
| **ROW (main)** | Primary Aria data stream path |
| **ROW NonOPG** | Non-OPG Aria data if applicable |
| **EUDB (main)** | EU Data Boundary path |
| **EUDB NonOPG** | EU Non-OPG path if applicable |

> **Source Repositories** can be "Unknown". **Event Sink** paths are MANDATORY.

#### If CREATING a New ESA

1. Copy the template from `templates/esa-template.md` (see `references/esa-guidelines.md` for guidelines)
2. Fill in all sections following the template structure
3. Create JSON schema files for each event type
4. Leave Id blank — Blackstone Eng generates it

#### If EDITING an Existing ESA

1. Locate the feature section in "Telemetry to be Emitted"
2. Add new events to the event definition table
3. Update Filter Clauses and Additional Requirements
4. Update JSON schema `constraints.oneOf` arrays

### Step 5: Validate Changes
Validate that the ESA and schema changes compile:

```powershell
$reposRoot = (git rev-parse --show-toplevel) | Split-Path
cd "$reposRoot\IDEAsComSchema\sources\dev\Blackstone"

# Build Definitions (validates ESA markdown + JSON schemas)
.\Invoke-BlackstoneBuild.ps1 -ActionType Build -ProjectName "Definitions"

# Review Changes
cd "$reposRoot\IDEAsComSchema"
git status
git diff
```

Present changes to user for review. User decides whether to commit and create PR.

### Output

When this skill completes, provide the following structured output:

| Field | Description |
|-------|-------------|
| **ESA file URL** | Full ADO URL to the ESA markdown file in IDEAsComSchema — on the PR branch if changes were made, or on `master` if no changes were needed. Must be a clickable URL (e.g. `https://o365exchange.visualstudio.com/O365%20Core/_git/IDEAsComSchema?version=GB<PR-branch-name>&path=/sources/dev/.../ESA_File.md`). |
---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| ESA document structure unclear | Read official Template and Dos/Don'ts; follow existing ESA examples |
| Cannot find existing ESA | Search with different name variations; check both `Agreements/` and `Schemas/` |
| JSON schema validation errors | Ensure required fields present; verify `namespaceRef` path and field types |
| Unknown Source Repository | Write `Unknown` with note to contact team — this is acceptable |
| Missing Event Sink paths | **Must** trace from connector files — not optional |

---

## Self-Assessment

### Usage Validation

This skill should trigger when:
- User says: "update ESA", "create ESA", "add to ESA", "document constraints in ESA"
- The `agile-metric-dependency-tracing` skill has produced a `.tmp/esa-constraints-*.md` file.

### Test Scenarios

| # | Input | Expected Behavior |
|---|-------|-------------------|
| 1 | "update ESA for CopilotActiveUsers" (no constraints file) | Stop — tell user to run `agile-metric-dependency-tracing` first |
| 2 | "continue ESA update" (constraints file exists) | Read constraints file → Steps 1-5 → ESA updates → show diff |
| 3 | Constraints with new `EventType` values | Add to event table, update Filter Clauses, update JSON `constraints.oneOf` |
| 4 | Constraints with nested object field | Document in Additional Requirements + JSON schema with nested `properties` |
| 5 | No existing ESA found | Copy template, create both `.md` and `.json` files |

---

## References

| File | Content |
|------|---------|
| `templates/esa-template.md` | ESA markdown template with checklist |
| `templates/json-schema-template.md` | JSON schema template, field types, constraint patterns |
| `references/esa-guidelines.md` | Official doc links, Dos/Don'ts, file locations, pre-check commands |
| `references/esa-examples.md` | Full constraint-to-ESA transformation examples (5 scenarios) |

---

## Related Skills

| Skill | Relationship |
|-------|--------------|
| `agile-metric-dependency-tracing` | Produces the markdown constraints file this skill consumes |
| `agile-to-udm` | Orchestrates the full workflow including this skill |
| `azure-devops` | Create PR for ESA changes after updates are complete |
