# PII Scrub (OTEL & NonOTEL)

---

### Workflow

**Step 1: Get Incident**

If user does NOT provide an ICM incident ID or link, ask:
> "Please provide the ICM incident ID or link for the privacy incident you'd like to resolve."

Extract the incident ID from the user's input (e.g., `ICM700802959` or from URL `https://portal.microsofticm.com/imp/v5/incidents/details/700802959`).

Once the incident ID is obtained, fetch the incident details and context:
```
mcp_icm_get_incident_details_by_id({ incidentId: "<INCIDENT_ID>" })
mcp_icm_get_incident_context({ incidentId: "<INCIDENT_ID>" })
```

> **Note:** The MCP tools may not return the full text of the incident summary — in particular, the structured summary table (rows 1–10) is often truncated or missing. If any required field (Step 3) cannot be found after calling both tools, ask the user:
> "The incident summary appears to be incomplete in the fetched data. Could you please paste the content of the summary section (especially the table rows describing start time, end time, tenant IDs, data region, and affected columns)?"

**Step 2: Validate Incident is PII-Related**

Scan title, summary, and discussions for PII-related keywords:

| PII Keywords (title/summary) | Match? |
|-------------------------------|--------|
| "PII", "privacy", "PIIScrub", "pii scrub", "privacy incident", "privacy leak", "PII leak", "data leak", "personal data", "GDPR", "DSR", "data subject request", "scrub request" | Yes → Proceed |

**If NO PII keywords found** → Tell the user:
> "The incident **ICM \<id\>** does not appear to be related to PII or a privacy leak based on its title and content. Please verify and provide the correct incident link for the privacy issue you want to resolve."

**If PII keywords found** → Proceed to Step 3.

**Step 3: Extract & Validate Required Fields**

Parse the incident's **"Authored summary"** section and **user reply discussions** to extract the following required fields:

| # | Field | Required | How to Extract | Validation Rule |
|---|-------|----------|----------------|----------------|
| 1 | **Data Source** | Yes | Extract all AriaTenant GUIDs from the incident, then look each one up in the repo's allowed-list TSV files: `sources/dev/Resources/Event/Resource/NonOtelAllowedList.tsv` and `sources/dev/Resources/Event/Resource/OtelAllowedList.tsv`. **Do NOT rely on keywords like "Aria", "UTel", "OTel" in the incident text — they are unreliable.** | Each GUID must be found in one of the two TSV files. GUID in `NonOtelAllowedList.tsv` → **Aria (NonOTel)** → use `NonOtelMetaConfig.json`. GUID in `OtelAllowedList.tsv` → **OTel/UTel** → use `OtelMetaConfig.json`. GUID in both → use both MetaConfig files. GUID not found in either → tell user: "GUID `<guid>` was not found in either allowed-list TSV. This PII incident involves a data source we cannot handle through this PIIScrub pipeline. Please escalate to the appropriate team." **Stop here.** |
| 2 | **Scrub Start Time** | Yes | Date in format `YYYY-MM-DD` from summary ("start time", "start date", "from") | Must be a valid date. This is **inclusive**. Both OTel and NonOTel datasets have a **366-day retention**. Since scrubbing takes time, if the upstream-provided start date is earlier than **today − 330 days**, configure it as today − 330 days instead (leaving a 36-day buffer before data expires). |
| 3 | **Scrub End Time** | Yes | Date in format `YYYY-MM-DD` from summary ("end time", "end date", "to") | Must be a valid date. This is **inclusive** in the incident but will be converted to **exclusive** (+1 day) in scrubConfig `endDate`. |
| 4 | **AriaTenant ID** | Yes | Look for GUIDs (32 hex chars, often hyphenated) in summary/discussions | Must be a list of valid GUIDs (e.g., `0da1917aa56040d3a011c3813ca36107`). May appear as `TenantId`, `Aria Tenant`, `OMSTenantId`. **GUID format is the ONLY acceptable format — our job performance depends on filtering by tenant GUID. Namespace names (e.g., `oxoaugloopprod`), cluster names (e.g., `oariashared`), table name patterns, or any non-GUID string are NOT acceptable. Do NOT attempt to resolve non-GUIDs via Kusto, API, or any other method. Mark this field as Missing and ask the user or incident creator to provide the correct GUID.** |
| 5 | **Impacted Data Region** | Yes | Look for "RoW", "EUDB", "Both", "ROW", "EU" in summary/discussions | Must be one of: `RoW`, `EUDB`, or `Both`. Maps to `dataBoundaries` in test plans. **If the incident does not explicitly mention a region, default to `Both` (ROW + EUDB).** |
| 6 | **Scrubbing Filter** | Yes | Look for filter/condition expressions describing impacted rows and columns. If a Kusto query is provided, derive the filter from its WHERE clauses and map Kusto column names to EventView column names. | Must be a valid scrub filter condition. It does NOT need to contain event names specifically — any correct column-level filter is acceptable (e.g., `UserInfo_Id LIKE "%@%"`). **When deriving from a Kusto query:** (1) Skip time/date filters (e.g., `Event_Time > ago(7d)`), cluster names, and table names (tables relate to AriaTenant ID, handled separately via GUID). (2) Map Kusto column names to EventView column names — see "Construct Filter Logic" in Step 4a below for mapping rules and reference tables. (3) **Application Name alone is NOT a valid filter.** If the provided info is still incomplete or ambiguous after applying these rules, mark as Missing and ask for clarification. |
| 7 | **Columns to Scrub** | Yes | Identify which columns/keys contain PII from the incident description, Kusto query SELECT/project columns, or discussion. Look for column names, map keys, or field names that hold the leaked data. | Must identify the EventView column name and (if applicable) the specific key within that column. Map Kusto column names to EventView columns using the same mapping rules as field 6. Most PII lives in `StringMap` keys — identify the specific key(s) (e.g., `ErrorMessage`, `message`, `UserInfo_Id`). If PII is in a top-level column (e.g., `UserInfo_Id`, `PageViewId`), record the column name directly. See "Determine Columns to Scrub" in Step 4a for the full decision tree and `expectedValue` patterns. |

**Extraction sources (in priority order):**
1. ICM discussions → **newest replies first** (most recent user/OCE replies contain the corrected and up-to-date information; summary and older conversations may be outdated or incorrect)
2. ICM summary → "Authored summary" section (use as fallback; may contain stale or preliminary data)
3. User's chat messages in current conversation

> **Important:** When the same field appears in both the summary and a newer discussion reply, always prefer the value from the newest discussion.

**After extraction, present findings to user:**

```markdown
## PII Incident Field Extraction — ICM <id>

| # | Field | Status | Value |
|---|-------|--------|-------|
| 1 | Data Source | Found / Missing | <value or "Not found"> |
| 2 | Scrub Start Time | Found / Missing | <value or "Not found"> |
| 3 | Scrub End Time | Found / Missing | <value or "Not found"> |
| 4 | AriaTenant ID | Found / Missing | <value or "Not found"> |
| 5 | Data Region | Found / Missing | <value or "Not found"> |
| 6 | Scrubbing Filter | Found / Missing | <value or "Not found"> |
| 7 | Columns to Scrub | Found / Missing | <value or "Not found"> |
```

**If any required field is missing**, ask the user to provide it:
> "The following required fields are missing from the incident: **[list missing fields]**. Please provide them, or ask the incident creator to update the ICM with this information."

**If all fields are present** → Proceed to Step 4.

**Step 4: Determine Current Progress**

Once all required fields are extracted, check the conversation history and incident discussions to determine which step the user is at:

| Check | Current Step | Next Action |
|-------|-------------|-------------|
| All fields extracted, no config created | **Step 4a: Build scrubConfig** | Construct scrubConfig JSON, identify MetaConfig file (OTel or NonOTel) |
| scrubConfig created, no evaluation done | **Step 4b: Impact Evaluation** | Set up evaluation config, build test plan, deploy evaluation |
| Evaluation done, waiting for confirmation | **Step 4c: Await Confirmation** | Check ICM conversation history for confirmation that impact is under expectation. If confirmed, proceed to Step 4d. If confirmation is negative (impact not as expected), paste the filter logic to ICM chat and ask the incident creator what's wrong. Wait for response. |
| Confirmation received, no PR yet | **Step 4d: Build & PR** | Build solution, create PR (remind: DO NOT test-run PII pipelines!) |
| PR merged/deployed | **Step 4e: Post-Deploy** | Update ICM with `[Deployed, ETA is XXXX]` (deployed date + 37 work days) |

Present the current status to the user:
> "Based on the incident details, you are currently at **Step X**. Here's what we need to do next: ..."

Then follow the detailed reference documentation below for the appropriate step.

---

## Step 4a: Build scrubConfig

### 1. Map Incident Fields to scrubConfig

| Incident Field (from Step 3) | scrubConfig Field | Conversion Rule |
|------------------------------|-------------------|-----------------|
| Data Source | Which MetaConfig file to edit | Look up each GUID in `sources/dev/Resources/Event/Resource/NonOtelAllowedList.tsv` (→ `NonOtelMetaConfig.json`) and `sources/dev/Resources/Event/Resource/OtelAllowedList.tsv` (→ `OtelMetaConfig.json`). GUID in both files → edit both. Never determine this from incident text labels. |
| Scrub Start Time | `startDate` (inclusive) | Both OTel and NonOTel datasets have a **366-day retention**. Use `max(today − 330 days, incidentStartDate)` as the effective start date (the 36-day buffer accounts for scrubbing processing time). Format: `YYYY-MM-DDT00:00:00Z` |
| Scrub End Time | `endDate` (exclusive) | Add 1 day to the incident end time. Format: `YYYY-MM-DDT00:00:00Z` |
| AriaTenant ID | `includeTenantList` | List of GUIDs (remove hyphens if present) |
| Data Region | `dataBoundaries` (in test plans) | `RoW` -> `["ROW"]`, `EUDB` -> `["EUDB"]`, `Both` -> `["ROW", "EUDB"]`. **Only include the regions specified in the incident — do NOT add extra regions. If no region is specified, default to `["ROW", "EUDB"]`.** |
| Scrubbing Filter | `filter` | Convert to evaluation condition (see filter logic below) |
| Columns to Scrub | `columns` | See "Determine Columns to Scrub" section below |

### 2. Construct Filter Logic

**Event name conversion:** Event names with underscores (`_`) or other separators must be converted to dots (`.`).
- Example: `Office_ProjectPlanner_Planner_Diagnostics` -> `Office.ProjectPlanner.Planner.Diagnostics`
- Format: `EventInfo_Name IN ("Office.DesignerApp.EventName")`

**Column mapping** -- Kusto column names must be mapped to EventView column names before use in scrub filters:
- For **OTel/UTel** data, see the full mapping table: [How-OTELJS-Kusto-column-mapped-to-OTel-EventView](#how-oteljs-kusto-column-mapped-to-otel-eventview)
- For **Aria** data, see the full mapping table: [How-Aria-Kusto-column-mapped-to-Aria-EventView](#how-aria-kusto-column-mapped-to-aria-eventview)
- **⚠️ IMPORTANT — `Data_` prefix must ALWAYS be stripped:** Kusto columns prefixed with `Data_` or `Data.` map to StringMap keys by removing the prefix entirely. **Never use the raw Kusto column name with its prefix as a StringMap key — the scrub will silently match zero rows.**
  - `Data_ABC` → key is `ABC`
  - `ABC_DEF`  → key is `ABC.CEF`
  - `Data_ABC_DEF` → key is `ABC_CEF` *(note: also used as a top-level StringMap key in NonOtel)*
- Other common patterns: Kusto `User_PrimaryIdentityHash` → OTel EventView top-level column `UserInfo_Id`
- If a Kusto column doesn't appear in the mapping table, it most likely lives in `StringMap`. Convert underscores (`_`) to dots (`.`) and wrap in `StringMap["..."]`. Example: Kusto `ABC_DEF` → `StringMap["ABC.DEF"]`, `Data_ABC` → `StringMap["ABC"]`, `Data_ABC_DEF` → `StringMap["ABC_DEF"]`
- Most customer-provided columns can be found in `StringMap`

### 3. Determine Columns to Scrub

Identify which EventView columns contain PII and construct the `columns` array for scrubConfig.

**Decision tree:**

1. **PII is in a specific key within `StringMap`** (most common case ~95%):
   - Single key: `{"name": "StringMap", "expectedValue": "ScrubMap.ScrubStringMap(StringMap, \"<key>\")"}`
   - Multiple keys: `{"name": "StringMap", "expectedValue": "ScrubMap.ScrubMultipleColumnsInStringMap(StringMap, \"<key1>,<key2>,<key3>\")"}`
   - Example: PII in `ErrorMessage` key → `ScrubMap.ScrubStringMap(StringMap, "ErrorMessage")`

2. **PII is in a specific key within `IntegerMap` or `DoubleMap`**:
   - `{"name": "IntegerMap", "expectedValue": "ScrubMap.ScrubMultipleColumnsInIntegerMap(IntegerMap, \"<key1>,<key2>\")"}`

3. **PII is in a specific key within `DataContractInstances`**:
   - `{"name": "DataContractInstances", "expectedValue": "ScrubMap.ScrubStringMap(DataContractInstances, \"<key>\")"}`

4. **PII is in a top-level column** (e.g., `UserInfo_Id`, `PageViewId`):
   - Set to empty: `{"name": "<ColumnName>", "expectedValue": "string.Empty"}`

5. **Complex scrub logic** (conditional replacement, JSON parsing, etc.):
   - Create a C# helper class (see Section 4 below) and reference it: `{"name": "StringMap", "expectedValue": "ICMXXXXXXXXX.ScrubMap(StringMap)"}`

**How to identify the key name:** The Kusto column name from the incident typically maps to a key inside `StringMap`. Apply the same column mapping rules from Section 2 above:
- Kusto `Data_ABC` → key is `ABC` (strip `Data_` prefix)
- Kusto `ABC_DEF` → key is `ABC.DEF` (convert `_` to `.`)
- Kusto `Data_ABC_DEF` → key is `ABC_DEF` (only strip `Data_` prefix if also have `_`)
- If the Kusto column maps to a known top-level EventView column (e.g., `User_PrimaryIdentityHash` → `UserInfo_Id`), use pattern 4 above instead

### 4. Identify MetaConfig File

| Scenario | MetaConfig Path |
|----------|-----------------|
| **OTel** | `PLSUsageCurated/Event/Otel/metaconfigs/OtelMetaConfig.json` |
| **NonOTel** | `PLSUsageCurated/Event/NonOtel/metaconfigs/NonOtelMetaConfig.json` |

Add your `scrubConfig` entry into the `scrubConfig` array in the appropriate file.

If custom utility functions are needed in the filter logic, add them to:

| Scenario | Code Path | Namespace |
|----------|-----------|-----------|
| **OTel** | `Resources/Event/Pipelines/Otel/PIIScrub/ICMXXXXXXXXX.cs` | `Internal.IDEAs.Event.Pipelines.Otel.PIIScrub` |
| **NonOTel** | `Resources/Event/Pipelines/NonOtel/PIIScrub/ICMXXXXXXXXX.cs` | `Internal.IDEAs.Event.Pipelines.NonOtel.PIIScrub` |
**When to create a helper class:** If the filter/scrub logic is complex — e.g., it involves map/JSON manipulation, conditional value replacement within `StringMap` or `ExtendedProperties`, or logic that cannot be expressed as a simple inline filter string — you **must** create a C# helper class. The scrubConfig `filter` and `columns` fields then reference the helper methods.

**Helper class template (OTel example):**

```csharp
namespace Internal.IDEAs.Event.Pipelines.Otel.PIIScrub
{
    using System;
    using System.Collections.Generic;
    using Microsoft.SCOPE.Types;

    /// <summary>
    /// The helper functions for PIIScrub ICMXXXXXXXXX.
    /// </summary>
    public static class ICMXXXXXXXXX
    {
        public static ScopeMap<string, string> ScrubMap(ScopeMap<string, string> input)
        {
            var updates = new List<KeyValuePair<string, string>>()
            {
                new KeyValuePair<string, string>("key2", input["key2"] + "Updated"),
                new KeyValuePair<string, string>("A", "B"),
            };
            ScopeMap<string, string> result = new ScopeMap<string, string>(input, updates);
            return result;
        }
    }
}
```

**Usage in scrubConfig:** Reference the helper in `columns` → `"expectedValue": "ICMXXXXXXXXX.ScrubMap(StringMap)"`. You can also add a boolean method (e.g., `IsEventRemovable`) and call it in `filter` → `"ICMXXXXXXXXX.IsEventRemovable(StringMap)"`.

**Helper class template for delete/complex filter (OTel example):**

When the incident requires row deletion with complex matching logic, use `IsEventRemovable` as the filter function:

```csharp
namespace Internal.IDEAs.Event.Pipelines.Otel.PIIScrub
{
    using System;
    using System.Collections.Generic;
    using Microsoft.SCOPE.Types;

    /// <summary>
    /// The helper functions for PIIScrub ICMXXXXXXXXX.
    /// </summary>
    public static class ICMXXXXXXXXX
    {
        public static bool IsEventRemovable(ScopeMap<string, string> stringMap)
        {
            var eventName = stringMap["event_name"];
            var properties = stringMap["properties"];
            return
                (eventName == "IntelligenceStatistic.QuestionSuggestion.Seen"
                    || eventName == "IntelligenceStatistic.QuestionSuggestion.Kept")
                && properties.Contains("QuestionSuggestion")
                && properties.Contains("Id\":\"r");
        }
    }
}
```

**Usage in delete scrubConfig:** `"filter": "EventInfo_Name IN (\"kustocubelog\") AND ICMXXXXXXXXX.IsEventRemovable(StringMap)"`

### 5. scrubConfig Attribute Reference

| Attribute | Type | Description | Sample Value |
|-----------|------|-------------|--------------|
| `name` | string | ICM number. Recommended format: `"ICMXXXXXXXXX"` | `"ICM123456789"` |
| `startDate` | string | Scrub start date (**inclusive**). If upstream start date is earlier than today - 330 days, configure as today - 330 days instead. | `"2021-07-28T00:00:00Z"` |
| `endDate` | string | Scrub end date (**exclusive**) | `"2021-07-29T00:00:00Z"` |
| `owner` | string | PII incident owner alias | `"yuemzhan"` |
| `type` | string | Scrub type. `"update"` = overwrite specific columns (most common). `"delete"` = remove entire rows (**dangerous — see delete warning below**). | `"update"` |
| `includeTenantList` | List\<string\> | Tenant list included in the scrub | `["0da1917aa56040d3a011c3813ca36107"]` |
| `filter` | string | Expression that filters impacted rows | `"EventInfo_Name IN (\"kustocubelog\") AND ICM133333335.IsEventRemovable(StringMap)"` |
| `active` | bool | Whether this incident is active (under scrub process) | `true` |
| `getApproved` | bool | **Required for `type: "delete"` only.** Must be `true` — indicates Jiankun Chen has approved the delete in ICM chat history. | `true` |
| `tokenAllocation` | int | Optional, default is 100 | `150` |
| `columns` | List\<Object\> | Columns to update. Each entry has `"name"` and `"expectedValue"` | `[{"name":"StringMap","expectedValue":"ICM133333334.ScrubMap(StringMap)"}]` |

### 6. scrubConfig Example

```json
"scrubConfig": [
  {
    "name": "ICM133333334",
    "owner": "yuemzhan",
    "type": "update",
    "includeTenantList": [
      "c1a0db0127964674a0d62fde5ab0fe62"
    ],
    "columns": [
      {
        "name": "StringMap",
        "expectedValue": "ICM133333334.ScrubMap(StringMap)"
      },
      {
        "name": "OfficeRelease_Channel",
        "expectedValue": "string.Empty"
      }
    ],
    "active": true,
    "startDate": "2021-07-28T00:00:00Z",
    "endDate": "2021-07-29T00:00:00Z",
    "dataBoundaries": [
          "ROW",
          "EUDB"
        ],
    "filter": "EventInfo_Name IN (\"Office.Licensing.Nul.Storage.GetPerpetualLicenseStoragePath\")"
  }
]
```

> **⚠️ Delete Type Warning:** If `type` is `"delete"`, the matching rows will be **permanently removed** from production data. This is a high-risk action. Before proceeding:
> 1. Confirm with the incident creator that row deletion (not column update) is truly required.
> 2. **Jiankun Chen must approve** the delete in the ICM chat history. Search the discussions for his explicit approval.
> 3. Set `"getApproved": true` in the scrubConfig. If approval is not found, do NOT proceed — ask the user to get approval first.
> 4. Delete configs have **no `columns` array** — the entire row is removed.

**Delete type scrubConfig example:**

```json
"scrubConfig": [
  {
    "name": "ICM133333335",
    "owner": "yuemzhan",
    "type": "delete",
    "includeTenantList": [
      "0da1917aa56040d3a011c3813ca36107",
      "c4388c977297413bb054bad1acf0ade1"
    ],
    "startDate": "2021-07-28T00:00:00Z",
    "endDate": "2021-07-29T00:00:00Z",
    "filter": "EventInfo_Name IN (\"kustocubelog\") AND ICM133333335.IsEventRemovable(StringMap)",
    "active": true,
    "getApproved": true,
    "dataBoundaries": [
          "ROW",
          "EUDB"
        ]
  }
]
```

### 7. Self-Validation Checklist

After generating the scrubConfig and any C# helper class, run through every item below **before** proceeding. Fix any failures before moving on.

#### scrubConfig JSON

| # | Rule | How to Check |
|---|------|-------------|
| 1 | `name` matches ICM number exactly (e.g. `"ICM753322335"`) | Compare with incident ID |
| 2 | `owner` is a valid alias (from incident `contactAlias` or `owningTeam`) | Check incident details |
| 3 | `type` is `"update"` (column scrub) or `"delete"` (row removal). Default to `"update"` unless row deletion is explicitly required | Confirm with incident description |
| 4 | `includeTenantList` contains only 32-char hex GUIDs, **no hyphens** | Regex: `/^[0-9a-f]{32}$/` per entry |
| 5 | `startDate` = `max(today − 330 days, incidentStartDate)` in format `YYYY-MM-DDT00:00:00Z`. Both OTel and NonOTel have 366-day retention; the 330-day floor leaves a 36-day buffer for scrubbing to complete before data expires. | Calculate from today's date |
| 6 | `endDate` = incident end date **+ 1 day** (exclusive) in format `YYYY-MM-DDT00:00:00Z` | Verify +1 day applied |
| 7 | `active` is `true` for all new entries | Check field present and set to `true` |
| 8 | `filter` event names use **dots** (`.`), not underscores (e.g. `Office.Word.Online.Health` not `Office_Word_Online_Health`) | Scan event name strings in filter |
| 9 | `filter` and `columns` do **NOT** use raw Kusto column names with `Data_` prefix — the prefix must be stripped (e.g. `"message"` not `"Data_message"`) | Search for `Data_` in filter/expectedValue strings |
| 10 | For `"type": "update"`: `columns` array is present and non-empty | Check array exists |
| 11 | For `"type": "delete"`: `columns` array is **absent**, and `"getApproved": true` is set | Verify no `columns` field; verify Jiankun Chen approval in ICM discussions |
| 12 | MetaConfig file matches GUID lookup: each GUID searched in `sources/dev/Resources/Event/Resource/NonOtelAllowedList.tsv` (→ `NonOtelMetaConfig.json`) and `sources/dev/Resources/Event/Resource/OtelAllowedList.tsv` (→ `OtelMetaConfig.json`) | `grep -i <guid> sources/dev/Resources/Event/Resource/NonOtelAllowedList.tsv` and `OtelAllowedList.tsv` |

#### C# Helper Class (if created)

| # | Rule | How to Check |
|---|------|-------------|
| 13 | File is named `ICM<id>.cs` and placed in the correct path (`Otel/PIIScrub/` or `NonOtel/PIIScrub/`) | Verify file path |
| 14 | Namespace matches pipeline type: `Internal.IDEAs.Event.Pipelines.Otel.PIIScrub` or `...NonOtel.PIIScrub` | Check `namespace` declaration |
| 15 | Class is decorated with `[ExcludeFromCodeCoverage]` | Check attribute present |
| 16 | StringMap key lookups do **NOT** include `Data_` or `Data.` prefix — strip it entirely (e.g. `stringMap["abc"]` not `stringMap["Data_abc"]`; `stringMap["abc_def"]` not `stringMap["Data.abc_def"]`) | Scan all `stringMap["..."]` accesses |
| 17 | `filter` in scrubConfig references the helper method correctly (e.g. `ICM753322335.IsRowImpacted(StringMap)`) | Cross-check filter string against C# method name |
| 18 | `expectedValue` in `columns` references the helper method correctly (e.g. `ICM753322335.ScrubMap(StringMap)`) | Cross-check expectedValue against C# method name |
| 19 | All `catch` blocks do not swallow exceptions silently in a way that could cause incorrect scrubbing (returning `null`/original is safe; returning an empty scrubbed value unconditionally is not) | Review exception handling |

If **all checks pass** → proceed to Step 4b (Impact Evaluation) or Step 4d (Build & PR).

### 8. After Config is Built

1. If unsure about the config, run an **Impact Evaluation** (Step 4b) first. If impact is zero, it usually indicates a config issue rather than a data issue.
2. Once confident, proceed to **Step 4d: Build & PR**.

---

## Step 4b: Impact Evaluation

### Process

1. Edit your evaluation setting in the appropriate MetaConfig file. The `name` should match the `scrubConfig` name.
   ```json
   "evaluation": {
     "name": "ICM133333333",
     "startDate": "2021-09-01T00:00:00Z",
     "endDate": "2021-09-03T00:00:00Z"
   }
   ```
   > Note: `endDate` is **exclusive**. Usually validate 7 days of data within the scrub period.

2. Build the solution:
   ```powershell
   cd {repoRoot}/sources/dev/PLSUsageCurated; msbuild
   ```
   Evaluation pipelines will be generated in:
   - **OTel**: `PLSUsageCurated/TemplateOutput/Event/Otel/metaconfigs/`
   - **NonOTel**: `PLSUsageCurated/TemplateOutput/Event/NonOtel/metaconfigs/`

3. Create a test plan file at `{repoRoot}/sources/dev/PLSUsageCurated/<ICM_ID>.test.json` following the patterns below. Set:
   - `projectFilePath`: absolute path to `{repoRoot}/sources/dev/PLSUsageCurated/PLSUsageCurated.csproj`
   - `testId`: a newly generated GUID (e.g. run `[guid]::NewGuid()` in PowerShell)
   - `dataBoundaries`: **only include the regions from the incident** — `["ROW"]` for RoW-only, `["EUDB"]` for EUDB-only, `["ROW", "EUDB"]` for Both. Do NOT include a region that the incident does not cover.

4. Deploy your test plan: `nitro test {repoRoot}/sources/dev/PLSUsageCurated/<ICM_ID>.test.json -d <ICM_ID> -p "{repoRoot}/sources/dev/PLSUsageCurated/PLSUsageCurated.csproj"`

5. Monitor the test plan status until all pipeline runs complete successfully in all applicable regions (only the regions included in the test plan).
   - Open the Nitro Wizard debug page for each applicable region:
     - ROW (if applicable): `https://nitrowizardprod.azurewebsites.net/debug/{username}{ICM_ID}-ROW`
     - EUDB (if applicable): `https://nitrowizardprod.azurewebsites.net/debug/{username}{ICM_ID}-EUDB`
   - Use Playwright MCP tools to poll each URL:
     1. Navigate: `mcp_playwright_browser_navigate({ url: "<url>" })`
     2. Take snapshot: `mcp_playwright_browser_snapshot({})`
     3. If still running: wait 5 minutes via `mcp_playwright_browser_wait_for({ time: 300 })`, then refresh via `mcp_playwright_browser_press_key({ key: "F5" })` and repeat from step 2
   - Wait until **all** pipelines in both regions show **Succeeded** before proceeding.

6. After all pipelines succeed, check the evaluation result manually by looking at the stats merge output file. The path pattern is:

   **ROW (COSMOS)**
   - NonOTel: `/shares/IDEAs.Prod.Data/Publish/Usage/User/Neutral/Events/AriaEvent/Streams/v1/{yyyy}/{MM}/NonOtel_Scrub_StatsMerge_<ICM_ID>_Dst_{yyyy}_{MM}_{dd}.ss`
   - OTel: `/shares/IDEAs.Prod.Data/Publish/Usage/User/Neutral/Events/OtelEvent/Streams/v1/{yyyy}/{MM}/Otel_Scrub_StatsMerge_<ICM_ID>_Dst_{yyyy}_{MM}_{dd}.ss`

   **EUDB (ADLS)**
   - NonOTel: `abfss://assets@ideasneuproddata.dfs.core.windows.net/local/Publish/Usage/User/Neutral/Events/AriaEvent/Streams/v1/{yyyy}/{MM}/NonOtel_Scrub_StatsMerge_<ICM_ID>_Dst_{yyyy}_{MM}_{dd}.ss`
   - OTel: `abfss://assets@ideasneuproddata.dfs.core.windows.net/local/Publish/Usage/User/Neutral/Events/OtelEvent/Streams/v1/{yyyy}/{MM}/Otel_Scrub_StatsMerge_<ICM_ID>_Dst_{yyyy}_{MM}_{dd}.ss`

   Replace `{yyyy}`, `{MM}`, `{dd}` with the date corresponding to the last day of the evaluation window. Only check the paths for the regions included in the test plan — skip ROW paths if the incident is EUDB-only, and skip EUDB paths if the incident is ROW-only. Share the row count(s) with the incident creator to confirm the impact is as expected.

> If confirmation is negative (impact not as expected), keep the `evaluation` field in the MetaConfig and return to **Step 4a** to revise the filter logic. Re-run evaluation after fixing.

---

## Step 4d: Build & PR

1. Get confirmation from the incident creator that the evaluation impact result looks correct (e.g., the impacted row count matches their expectation). Any explicit acknowledgement that the impact is good is sufficient — no specific wording is required.
2. **Reset** the `evaluation` field to `null` in `NonOtelMetaConfig.json` or `OtelMetaConfig.json`: `"evaluation": null`. Do **not** delete the field entirely.
3. Build the solution and send out the PR for review:
   ```powershell
   cd {repoRoot}/sources/dev/PLSUsageCurated; msbuild
   ```
   > **DO NOT run any test plans on PII update pipelines** (`OtelUpdate_ICMxxxxxxxxx_Pipeline`, `NonOtelUpdate_ICMxxxxxxxxx_Pipeline`) -- they modify production data.
4. Create and submit a PR. **Only stage files under `sources/dev/PLSUsageCurated/` and `sources/dev/Resources/`** — do NOT include `.github/` changes. Use the **`azure-devops` skill** to execute the PR creation steps below.

   ```powershell
   # Step 1: Get your Microsoft alias
   $alias = git config user.email | ForEach-Object { $_.Split('@')[0] }

   # Step 2: Create a personal branch
   git checkout -b users/$alias/pii-scrub-ICM<id>

   # Step 3: Stage ONLY the relevant files (exclude .github)
   git add sources/dev/PLSUsageCurated/ sources/dev/Resources/
   git commit -m "PII Scrub: ICM<id> - <brief description>"
   git push -u origin users/$alias/pii-scrub-ICM<id>

   # Step 4: Read the PR template
   git show origin/master:docs/pull_request_template.md

   # Step 5: Create PR description file (.tmp/pr-desc.md) and submit PR
   npx -y bun .github/skills/telemetry/helix.ts create-pr `
       --title "PII Scrub: ICM<id> - <brief description>" `
       --description-file ".tmp/pr-desc.md"
   ```

   **PR description guidance:**
   - This is a PII scrub — no Nitro V2 test deployment is applicable.
   - Use **Option 2** (Test Exception Reason): `"PII scrub config update only — DO NOT run update pipelines as they modify production data. Validated via evaluation pipeline (ICM<id>)."`
   - Relate the PR to the ICM work item if one exists (`--work-item-ids`).

---

## Step 4e: Post-Deploy

1. After deployed, update ICM discussion with pattern: **`[Deployed, ETA is XXXX]`**. ETA = deployed date + 37 days (ensure result is a work day).

### OTel Evaluation Test Plan Example

```json
{
  "$schema": "https://pipelinestudioschema.azureedge.net/test/testPlan.v1.json",
  "projectFilePath": "{repoRoot}/sources/dev/PLSUsageCurated/PLSUsageCurated.csproj",
  "testId": "<generated-guid>",
  "pipelineRuns": [
    {
      "pipelineName": "Otel_Scrub_Evaluation_ICM133333333_Pipeline",
      "startTime": "2022-04-01T00:00:00Z",
      "endTime": "2022-04-05T00:00:00Z",
      "dataBoundaries": ["ROW", "EUDB"]
    },
    {
      "pipelineName": "Otel_Scrub_Merge_ICM133333333_Pipeline",
      "startTime": "2022-04-05T00:00:00Z",
      "endTime": "2022-04-06T00:00:00Z",
      "dataBoundaries": ["ROW", "EUDB"]
    },
    {
      "pipelineName": "Otel_Scrub_Pump_ICM133333333_Pipeline",
      "startTime": "2022-04-05T00:00:00Z",
      "endTime": "2022-04-06T00:00:00Z",
      "dataBoundaries": ["ROW", "EUDB"]
    }
  ]
}
```

> **Note on `startTime`/`endTime` and `dataBoundaries`:**
> - Evaluation pipeline: `startTime` = `evaluation.startDate`, `endTime` = `evaluation.endDate`
> - Merge/Pump pipelines: `startTime` = `evaluation.endDate`, `endTime` = `evaluation.endDate + 1 day`
> - `dataBoundaries` must **only include the regions specified in the incident**: `["ROW"]`, `["EUDB"]`, or `["ROW", "EUDB"]` — do NOT add a region that the incident does not cover

### NonOTel Evaluation Test Plan Example

```json
{
  "$schema": "https://pipelinestudioschema.azureedge.net/test/testPlan.v1.json",
  "projectFilePath": "{repoRoot}/sources/dev/PLSUsageCurated/PLSUsageCurated.csproj",
  "testId": "<generated-guid>",
  "pipelineRuns": [
    {
      "pipelineName": "NonOtel_Scrub_Evaluation_ICM371218767_Pip",
      "startTime": "2023-02-01T00:00:00Z",
      "endTime": "2023-02-05T00:00:00Z",
      "dataBoundaries": ["ROW", "EUDB"]
    },
    {
      "pipelineName": "NonOtel_Scrub_Merge_ICM371218767_Pip",
      "startTime": "2023-02-05T00:00:00Z",
      "endTime": "2023-02-06T00:00:00Z",
      "dataBoundaries": ["ROW", "EUDB"]
    },
    {
      "pipelineName": "NonOtel_Scrub_Pump_ICM371218767_Pip",
      "startTime": "2023-02-05T00:00:00Z",
      "endTime": "2023-02-06T00:00:00Z",
      "dataBoundaries": ["ROW", "EUDB"]
    }
  ]
}
```

### Evaluation Attribute Reference

| Attribute | Type | Description | Sample Value |
|-----------|------|-------------|--------------|
| `name` | string | Must match the `scrubConfig` name | `"ICM123456789"` |
| `startDate` | string | Evaluation start date (**inclusive**), within the incident impact range. UTC format `YYYY-MM-DDTHH:mm:ssZ` | `"2021-07-28T00:00:00Z"` |
| `endDate` | string | Evaluation end date (**exclusive**), within the incident impact range. UTC format `YYYY-MM-DDTHH:mm:ssZ` | `"2021-07-29T00:00:00Z"` |

---


## How-OTELJS-Kusto-column-mapped-to-OTel-EventView
How-OTELJS-Kusto-column-mapped-to-OTel-EventView

| Column Name in Otel EventView | Column Type | Column Name in Raw data(Kusto) | Mandatory or Optional Columns | Description | From Session Meta event? | Core Schema |
| ----------------------------- | ----------- | ------------------------------ | ----------------------------- | ----------- | ------------------------ | ----------- |
|AppInfo_Name|string|**App.Name**|Mandatory|The official product name released to customers. Avoid code words, acronyms, or other concepts that require internal knowledge to decipher|No|Yes|
|AppInfo_Platform|string|**App.Platform**|Mandatory|Application platform information Should be in the enum values: Desktop, Web, Universal, Mobile. (Case insensitive)|No|Yes|
|AppInfo_ETag|string|AppInfo.ETag|Optional|Hash of ECS flight ids for experimentation|No||
|AppInfo_Language|string|Culture.UiLanguage or OfficeUiLangTag|Optional|Language of the App|Yes||
|AppInfo_ETag|string|AppInfo.ETag|Optional|Hash of ECS flight ids for experimentation|No||
|AppInfo_Language|string|Culture.UiLanguage OfficeUiLangTag|Optional|Language of the App|Yes||
|AppInfo_Version|string|App.Version Or AppInfo.Version|Optional|The version of the App, retrieved programmatically where possible. |No||
|AriaTenantId|string|**PipelineInfo.AccountId**|Mandatory|The TenantIdentifier defined in Aria|No|Yes|
|DeviceInfo_Class|string|DeviceClass|Optional|Indicates the device class that a device belongs to. There is a hierarchial relationship between Platform->Device Class. I.e. a device with a Platform value of Windows.Mobile could have possible DeviceClass values of Phone, Tablet, Hybrid etc. Refer to Device Family for OneCoreUAP for the full list of possible values.|Yes||
|DeviceInfo_ClientCountry|string|Device.NetworkCountry or Nexus.ClientCountry|Optional|Country of client, populated using reverse IP lookup using ClientIp.This is in ISO 3166-1 alpha-2 (2-letter country code) format.|No||
|DeviceInfo_Id|string|CommonSchema.ext.device.id |Optional|The device Id uniquely identifies the physical device, using platform available API’s.This allows correlation against Aria Hardware Inventory.|Yes||
|DeviceInfo_Make|string|DeviceManufacturer|Optional|The manufacturer or device OEM name|Yes||
|DeviceInfo_Model|string|DeviceModel|Optional|The model of the device of the App Client|Yes||
|DeviceInfo_NetworkProvider|string|DeviceInfo.NetworkProvider|Optional|NetworkProvider is the network or mobile operator (for example, ATT).|No||
|DeviceInfo_NetworkType|string|DeviceInfo.NetworkType|Optional|NetworkType is the network connectivity type of the device.|No||
|DeviceInfo_OsBuild|string|Device.OsBuild|Optional|The build version of the OS|No||
|DeviceInfo_OsName|string|**DeviceInfo.OsName**|Mandatory|Operating system name of the app client. |No||
|DeviceInfo_OsVersion|string|Device.OsVersion|Optional|The Operating system full version of the app client. |No||
|EventInfo_BaseType|string|Event.Contract or EventInfo.BaseType|Optional| |No||
|EventInfo_Id|string|Event.Id EventInfo.Id|Optional|Explanation-Globally unique ID for this event suitable for de-duping|No||
|EventInfo_InitId|string|EventInfo.InitId|Optional| |No||
|EventInfo_Name|string|Event.Name or EventInfo.Name |Mandatory|Explanation-Fully-qualified event name: 1. Each field in Event_Name should start with a capital letter. 2. Start with tenant namespace. i.e “Office.File.Create” is valid for “Office File” tenant, but invalid for “Office Excel” tenant. “Office.File.create” is invalid since the word ""create"" should start with an capital letter. Please refer to https://www.owiki.ms/wiki/Telemetry/Instrumentation/Event_Names|No|Yes|
|EventInfo_ReceivedTime|DateTime|Event.ReceivedTime PipelineInfo.IngestionTime|Mandatory|Explanation-Telemetry service UTC arrival time|No||
|EventInfo_SampleRate|double?|Event.SampleRate|Optional|xplanation-Event sample rate (between 0.0 and 1.0) in effect when this event was generated|No||
|EventInfo_SdkVersion|string|EventInfo.SdkVersion|Optional| |No||
|EventInfo_Sequence|long|EventInfo.Sequence|Optional|Explanation-Monotonically increasing integer unique within this session,suitable for event ordering and data loss detection|No||
|EventInfo_Time|DateTime|**EventInfo.Time or Event.Time**|Mandatory|The UTC time on the client when this event occurred|No|Yes|
|EventInfo_UploadTime|DateTime|**PipelineInfo.UploadTime**|Mandatory|Event upload time|No|Yes|
|OfficeApp_Branch|string|App.Branch|Optional|Devmain, Word TRB, etc.|No||
|OfficeClient_Id|Guid?|Office.ClientId or Client.Id|Optional|Aka OfficeUserId, SqmUserId|No||
|OfficeEvent_RuleId|uint?|Event.Rule|Optional|Explanation-ID portion of Rule|No||
|OfficeEvent_RuleInterfaces|string|Event.RuleInterfaces|Optional|Explanation-Interfaces adhered to by Rule|No||
|OfficeEvent_RuleVersion|ushort?|Event.Rule|Optional|Explanation-Version portion of Rule|No||
|OfficeEvent_SchemaVersion|long?|Event.SchemaVersion|Optional|Explanation-Office event schema version (0=O15 and early O16 clients, 1 or higher = Current client)|No||
|OfficeEvent_Sequence|long?|Event.Sequence|Optional|Explanation-Monotonically increasing integer unique within this session, suitable for event ordering and data loss detection|No||
|OfficeEvent_Source|string|Event.Source|Optional|Explanation-Client (or client proxy) that produced this event (“Nexus”, “Mso”, “Web”)|No||
|OfficeFeature_Name|string|Feature.Name|Optional|Explanation - ServerSideStamped|No||
|OfficeLegacy_AppId|long?|Legacy.AppId|Optional|Explanation-Enum value used to derive App.Name|No||
|OfficeLegacy_OsEnv|long?|Legacy.OsEnv|Optional|Explanation-Enum value used to derive App.Platform|No||
|OfficeLicense_ACID|Guid?|LicensingACID|Optional|Explanation-An atomic representation of the SKU and the license. Technically Licensing ACID is an identifier of the specific license that the current session is running|Yes| |
|OfficeLicense_Id|string|OlsLicenseId or OLSLicenseId or MachineKey|Optional|Explanation-An identifier of the product key that was used to license the client|Yes||
|OfficeNexus_Env|string|Nexus.Env|Optional|Edog, Prod, etc.|No||
|OfficeNexus_FrontEndMachine|string|Nexus.FrontEndMachine|Optional| |No||
|OfficeNexus_NetworkCost|string|Nexus.NetworkCost|Optional|Formerly on the Nexus metadata XML blob. Currently valid values are Low and Medium.|No||
|OfficeNexus_TransportRule|string|Nexus.TransportRule|Optional|For SendTelemetryEvent-based events that were uploaded via a rule, this is the rule that was used to for upload|No||
|OfficeNexus_UploadFormat|string|Nexus.UploadFormat|Optional|Explanation-Nexus upload payload format|No||
|OfficeNexus_UploadId|Guid|OfficeNexus.UploadId|Optional|Explanation-Globally unique ID for the Nexus upload payload|No||
|OfficeRelease_Audience|string|Release.Audience|Optional|Explanation-Specific deployment audience within AudienceGroup|No||
|OfficeRelease_AudienceGroup|string|Office.AudienceGroup or Release.AudienceGroup|Optional|Explanation-High-level deployment audience (ring)|No||
|OfficeRelease_Channel|string|Office.Channel or Release.Channel|Optional|Explanation-Release channel through which the app was deployed|No||
|OfficeRelease_Fork|string|Office.Fork or Release.Fork|Optional|Explanation-Monthly fork from which this app was built|No||
|SessionId|string|**Session.Id**|Mandatory|Id of the session which the event belongs to|No|Yes|
|ImpressionId|Guid?|Session.ImpressionId|Optional|ImpressionId |No||
|UserInfo_Id|string|**User.PrimaryIdentityHash**|Mandatory|The id uniquely identifies the user in an application-specific user namespace|No|Yes|
|UserInfo_IdType|string|**User.PrimaryIdentitySpace**|Mandatory|The type of the userId, it maps to the UserIdSpace in Odin This may be empty for Apps which do not require user sign-in|No|Yes|
|UserInfo_Language|string|OsLocaleTag|Optional|The user’s language in IETF language tag format, as described in RFC 4646.Examples of acceptable values include “en”, “pt-BR” and “zh-Hant-CN”.|Yes||
|UserInfo_OMSTenantId|string|User.TenantId|Optional|The GUID representing a given Office commercial tenant. |No||
|UserInfo_TimeZone|string|TimeZoneBiasInMinutes|Optional|The user’s time zone relative to UTC, in ISO 8601 time zone format. Examples of acceptable values include “+00”, “+07:00”, and “-1130”.|Yes||
|StringMap[""Target""]|string|Target|Optional|GDPR Export attribute,Document/content file path, e.g. Fullpath\MyDoc or UX element the action happened on if have it, e.g. CancelButton|No||
|StringMap[""PipelineInfo.ClientIp""]|string|PipelineInfo.ClientIp|Optional|GDPR Export attribute,IP Address (subnet address in IPv4 format)|No||
|StringMap[""InputMethod""]|string|InputMethod|Optional|GDPR Export attribute,Examples are mouse, keyboard, Trackpad, controller, touch, speech, etc.|No||
|StringMap[""SearchTerm""]|string|SearchTerm|Optional|GDPR Export attribute,The term the user searched (It’s only required for app search related actions).|No||
|StringMap[""SearchResult""]|string|SearchResult|Optional|GDPR Export attribute,The user selected/launched result/item (It’s only required for app search related actions).|No||

---

## How-Aria-Kusto-column-mapped-to-Aria-EventView
How-Aria-Kusto-column-mapped-to-Aria-EventView

| Column Name in ARIA EventView | Column Type | Column Name in Raw data(Kusto) | Mandatory or Optional Columns | Description |
| ----------------------------- | ----------- | ------------------------------ | ----------------------------- | ----------- |
|AriaTenantId|string|**PipelineInfo.AccountId**|Mandatory|The TenantIdentifier defined in Aria|
|EventInfo_Name|string|**EventInfo.Name**|Mandatory|Explanation-Fully-qualified event name|
|EventInfo_Time|DateTime|**EventInfo.Time**|Mandatory|The UTC time on the client when this event occurred|
|EventInfo_UploadTime|DateTime|**PipelineInfo.UploadTime**|Mandatory|Event upload time|
|EventInfo_Id|string|EventInfo.Id|Optional|Explanation-Globally unique ID for this event suitable for de-duping|
|EventInfo_InitId|string|EventInfo.InitId|Optional||
|EventInfo_Sequence|string|EventInfo.Sequence|Optional|Explanation-Monotonically increasing integer unique within this session, suitable for event ordering and data loss detection|
|EventInfo_SdkVersion|string|EventInfo.SdkVersion|Optional||
|EventInfo_ReceivedTime|DateTime|PipelineInfo.IngestionTime|Optional|Explanation-Telemetry service UTC arrival time|
|AppInfo_Name|string|**AppInfo.Name**|Mandatory|The official product name released to customers. Avoid code words, acronyms, or other concepts that require internal knowledge to decipher|
|AppInfo_Id|string|AppInfo.Id|Optional||
|AppInfo_Version|string|AppInfo.Version|Optional|The version of the App, retrieved programmatically where possible. |
|AppInfo_ETag|string|AppInfo.ETag|Optional|Hash of ECS flight ids for experimentation|
|AppInfo_Language|string|AppInfo.Language|Optional|The UI Language of the app client. |
|DeviceInfo_OsName|string|**DeviceInfo.OsName**|Mandatory|Operating system name of the app client. |
|DeviceInfo_Id|string|DeviceInfo.Id|Optional|The device Id uniquely identifies the physical device, using platform available API’s. This allows correlation against Aria Hardware Inventory.|
|DeviceInfo_Make|string|DeviceInfo.Make|Optional|The manufacturer or device OEM name|
|DeviceInfo_Model|string|DeviceInfo.Model|Optional|The model of the device of the App Client|
|DeviceInfo_NetworkProvider|string|DeviceInfo.NetworkProvider|Optional|NetworkProvider is the network or mobile operator (for example, ATT).|
|DeviceInfo_NetworkType|string|DeviceInfo.NetworkType|Optional|NetworkType is the network connectivity type of the device.|
|DeviceInfo_OsVersion|string|DeviceInfo.OsVersion|Optional|The Operating system full version of the app client. |
|DeviceInfo_OsBuild|string|DeviceInfo.OsBuild|Optional|The build version of the OS|
|DeviceInfo_ClientCountry|string|PipelineInfo.ClientCountry|Optional|Country of client, populated using reverse IP lookup using ClientIp. This is in ISO 3166-1 alpha-2 (2-letter country code) format.|
|UserInfo_Id |string|**UserInfo.Id**|Mandatory|The id uniquely identifies the user in an application-specific user namespace|
|UserInfo_IdType|string|**UserInfo.IdType**|Mandatory	|The type of the userId, it maps to the UserIdSpace in Odin This may be empty for Apps which do not require user sign-in|
|UserInfo_AdvertisingId|string|UserInfo.AdvertisingId|Optional||
|UserInfo_TimeZone|string|UserInfo.TimeZone|Optional|The user’s time zone relative to UTC|
|UserInfo_Language|string|UserInfo.Language|Optional|"The user’s language in IETF language tag format|
|UserInfo_OMSTenantId|string|UserInfo.OMSTenantId|Optional|The GUID representing a given Office commercial tenant. |
|Session_ImpressionId|Guid?|Session.ImpressionId|Optional|ImpressionId |
|StringMap[""Target""]|string|Target|Optional|GDPR Export attribute, Document/content file path, e.g. Fullpath\MyDoc or UX element the action happened on if have it, e.g. CancelButton|
|StringMap[""PipelineInfo.ClientIp""]|string|PipelineInfo.ClientIp|Optional|GDPR Export attribute,IP Address (subnet address in IPv4 format)|
|StringMap[""InputMethod""]|string|InputMethod|Optional|GDPR Export attribute,Examples are mouse, keyboard, Trackpad, controller, touch, speech, etc.|
|StringMap[""SearchTerm""]|string|SearchTerm|Optional|GDPR Export attribute,The term the user searched (It’s only required for app search related actions).|
|StringMap[""SearchResult""]|string|SearchResult|Optional|GDPR Export attribute,The user selected/launched result/item (It’s only required for app search related actions).|