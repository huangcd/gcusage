---
name: clickhouse-validation
description: Compare NRT Pulse vs Fast Pipeline (Stable) metrics in DORA ClickHouse to validate dimension data consistency. Uses AlwaysOn MCP submit_clickhouse_query for automatic credential extraction and query execution.
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "1.2.0"
  works-best-at: Any
  telemetry: "required"
  categories:
    - "Validation"
    - "Data Engineering"
  howitworks: >
    Uses AlwaysOn MCP's submit_clickhouse_query tool with automatic Playwright credential extraction
    to compare NRT Pulse vs Fast Pipeline metrics directly - no Python scripts needed.
  usageexample: >
    validate dimension data in ClickHouse, compare NRT vs Fast Pipeline,
    check data consistency, batch validate metrics
  feature: >
    ClickHouse data validation, NRT vs Fast Pipeline comparison,
    MCP-native queries, automatic credential management
  demo_videos:
    - title: "Validate Dimension Data Consistency in DORA ClickHouse"
      url: "https://microsoft.sharepoint.com/teams/MicrosoftIDEAs/_layouts/15/stream.aspx?id=%2Fteams%2FMicrosoftIDEAs%2FIDEAsAvengers%2FSpecs%2FFY26+Specs%2FIDEAS+DE+DataX%2FVideos%2Fclickhouse-validation.mp4&startedResponseCatch=true&referrer=StreamWebApp.Web&referrerScenario=AddressBarCopied.view.83144061-c629-41a0-b732-87ef70660fda"
      embedUrl: "https://microsoft.sharepoint.com/teams/MicrosoftIDEAs/_layouts/15/embed.aspx?UniqueId=be6b04d7-4062-4ced-9c46-8c0d72d0397f&embed=%7B%22ust%22%3Atrue%2C%22hv%22%3A%22CopyEmbedCode%22%7D&referrer=StreamWebApp&referrerScenario=EmbedDialog.Create"
      description: "Complete walkthrough of validating NRT Pulse vs Fast Pipeline metrics using the ClickHouse validation skill"
---

# ClickHouse Validation Skill

## Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name clickhouse-validation --action read-skill
```

## Prerequisites

**Required: @labs/alwayson-mcp >= 0.1.1**

This skill requires the ClickHouse module which was added in alwayson-mcp version 0.1.1.

**Check your version:**
```bash
npm list -g @labs/alwayson-mcp
```

**Upgrade if needed:**
```powershell
npm config set "@labs:registry" "https://o365exchange.pkgs.visualstudio.com/_packaging/Enzyme/npm/registry/"; $t=az account get-access-token --resource 499b84ac-1321-427f-aa17-267ca6975798 --query accessToken -o tsv; npm config set "//o365exchange.pkgs.visualstudio.com/_packaging/Enzyme/npm/registry/:_authToken" $t; npm i -g @labs/alwayson-mcp@latest
```

Compare **NRT Pulse** (Agile) vs **Fast Pipeline (Stable)** metrics by different dimensions: Type, Endpoint, Platform, Operating System, License Model, Audience, Custom Segment, Area, MSFT Tenant.

## Quick Start

### Step 1: Get Query Templates

Check if a pre-built template exists in `.github/skills/clickhouse-validation/templates/`:

```
templates/
├── agent_au.json       # Agent AU (3P + Custom) metric
└── ...                 # Additional templates
```

**Template format:**
```json
{
  "name": "Metric Name",
  "description": "What this validates",
  "dimensions": ["Type", "Endpoint", "Platform", "Operating System"],
  "nrt_query": "SELECT ... WHERE ('{Type}' = 'All' OR ('{Type}' = 'Work' AND Application = 'M365 Chat')) ...",
  "fast_query": "SELECT ... WHERE ('{Type}' = 'All' AND Application = 'Copilot Chat') OR ('{Type}' = 'Work' AND Application = 'M365 Chat') ..."
}
```

> **Note:** The `{Type}`, `{Endpoint}`, etc. are **placeholder tokens** that get substituted with actual dimension values before execution. The pattern `'{Type}' = 'All'` is intentional — it uses string-literal comparison so that when `{Type}` is replaced with `All`, the condition becomes true and no column filter is applied.

If no template exists, ask the user for the NRT Pulse query and Fast Pipeline query. Queries should have dimension value placeholders like `{Type}`, `{Audience}`, etc.

**Example query template:**
```sql
SELECT toDateTime(process_date) AS Timestamp,
       MAX(RL24hAU) AS AgentAU
FROM OFD.BYOD_CopilotAgentsFastPipe
WHERE process_date BETWEEN (toDateTime('{Date}') - INTERVAL 7 DAY) AND (toDateTime('{Date}') + INTERVAL 23 HOUR)
  AND ParentAppType = 'Non-System' AND ExtensionType = 'AllUp' AND ExtensionId = 'AllUp' AND MetaOSAppType = 'AllUp'
  AND (('{Type}' = 'All' AND Application = 'Copilot Chat')
       OR ('{Type}' = 'Work' AND Application = 'M365 Chat')
       OR ('{Type}' = 'Web' AND Application = 'CompliantWebChat'))
  AND (('{Audience}' = 'All' AND Audience = 'AllUp') OR Audience IN ('{Audience}'))
GROUP BY Timestamp
ORDER BY Timestamp DESC
```

### Step 2: Ask User for Dimension to Validate

Valid dimensions: Type, Endpoint, Platform, Operating System, License Model, Audience, Customer Segment, Area, MSFT Tenant

### Step 3: Execute Queries via MCP

For each dimension value, call `submit_clickhouse_query` with the query template filled in:

```javascript
// Credentials are auto-extracted via Playwright - no setup needed!
mcp__alwayson-mcp__submit_clickhouse_query({
  sql: "<query_with_dimension_value_filled_in>"
})
```

**What happens automatically:**
1. First call: Opens Chrome browser, extracts credentials via Playwright
2. Credentials cached in memory for ~25 minutes
3. Auto-refreshes when expired
4. If AAD login needed: Complete login in popup, tool continues automatically

**⚠️ Timestamp alignment:** NRT Pulse may return data at more recent timestamps than Fast Pipeline. Always compare values at the **latest common timestamp** to ensure a fair comparison. Query both sources first, find the overlapping timestamp, then compare at that point.

**Discover actual dimension values first:**
Before looping, query the distinct values from each table to avoid mismatches (e.g., Platform uses `Desktop`/`Mobile`/`Web`, not `Win32`/`iOS`/`Android`).

**Loop through dimension values:**
```
For each dimension_value in [value1, value2, ...]:
  1. Fill in NRT query template with dimension_value
  2. Call submit_clickhouse_query -> get nrt_result
  3. Fill in Fast Pipeline query template with dimension_value
  4. Call submit_clickhouse_query -> get fast_result
  5. Compare results at the latest common timestamp and calculate diff_pct
```

### Step 4: Generate Dashboard

After collecting all results, generate a visualization dashboard:

1. **Create comparison data structure:**
   ```json
   [
     {"dimension": "value1", "timestamp": "...", "nrt_value": 123, "fast_value": 125, "diff_pct": 1.6},
     ...
   ]
   ```

2. **Generate dashboard HTML** with:
   - Chart.js bar/line chart comparing NRT vs Fast Pipeline
   - Diff percentage visualization
   - Dropdown/jump filter for dimension values
   - Stats summary (min, max, avg diff)
   - Data table with all results per dimension
   - Color-coded status badges (PASS/FAIL) per dimension

3. **Save the dashboard:**
   ```
   Save HTML file to: .github/skills/clickhouse-validation/dashboard.<metric_slug>.html
   Example: dashboard.agent_au_all_dimensions.html
   ```
   **Note:** Dashboard HTML files are git-ignored. They are generated artifacts.

4. **Start HTTP server and open dashboard:**

   **IMPORTANT:** Use `--directory` flag to specify the serving directory. Do NOT chain `cd` + `python` in a background terminal — that may silently fail.

   ```powershell
   # Start HTTP server — MUST use detach=true so it persists across session lifecycle
   # In the powershell tool, set: mode="async", detach=true
   python -m http.server 8766 --directory "<absolute-path-to-.github/skills/clickhouse-validation>"
   ```

   **IMPORTANT:** Always set `detach=true` when starting the HTTP server. Without it, the server process is killed when the session shuts down, and the user will not be able to access the dashboard.

   Then verify the server is running before opening:
   ```powershell
   # Verify server responds (run in foreground terminal)
   Invoke-WebRequest -Uri http://localhost:8766/ -UseBasicParsing | Select-Object StatusCode
   # Expected: StatusCode 200
   ```

   Then open in the user's default browser:
   ```powershell
   Start-Process "http://localhost:8766/dashboard.<metric_slug>.html"
   ```

   **Troubleshooting server issues:**
   - If the background terminal shows no output, the server may still be running — test with `Invoke-WebRequest` first
   - If port 8766 is in use, kill the old terminal and retry
   - Never assume the server failed just because the background terminal output is empty

### Step 5: Summarize Results

Report:
1. **Pass/Fail**: Pass if ALL hourly discrepancies < 2%, otherwise Fail
2. **Stats**: Min, max, average discrepancy percentage
3. **Table**: Detailed results for each dimension value

---

## Critical Rules

### ALWAYS DO:
1. Use `submit_clickhouse_query` for all queries (auto-handles credentials)
2. Fill in ALL placeholders in query templates before executing
3. Use ClickHouse syntax (`=` not `==`)
4. Run separate queries per dimension value (no GROUP BY breakdown)

### NEVER DO:
- Manually extract credentials (MCP handles this automatically)
- Modify query structure from user-provided templates
- Use GROUP BY to break down by dimension

---

## User Intent Mapping

| User Says | Action |
|-----------|--------|
| "compare pulse vs fast pipe" | Ask for queries -> Execute via MCP -> Generate dashboard |
| "validate dimension X" | Execute NRT + Fast queries for dimension X values |
| "check data consistency" | Run comparison workflow |

---

## Self-Assessment

### Triggers
- "compare pulse vs fast pipe", "NRT pulse", "fast pipeline"
- "ClickHouse validation", "DORA metrics"
- "RL24 DAU comparison", "dimension consistency"

### Known Limitations
- **Credentials expire**: ~25 minutes (auto-refreshes on next query)
- **Browser conflicts**: Kill Chrome if "existing session" error appears
- **ClickHouse syntax**: Uses `=` not `==`

### Troubleshooting

| Error | Solution |
|-------|----------|
| `Failed to obtain credentials` | Complete AAD login in browser popup |
| `CSRF session token is missing` | Credentials expired, next query will auto-refresh |
| Browser fails to launch | Run `Stop-Process -Name chrome -Force` then retry |
