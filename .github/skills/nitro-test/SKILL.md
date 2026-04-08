---
name: nitro-test
description: >
  Creates and runs E2E tests for Nitro pipelines. Analyzes PR changes to identify 
  target entities and their upstream dependencies, generates minimal test plans (dev.ts), 
  deploys to Azure Data Factory, monitors pipeline execution, and verifies output data. 
  Validates view availability after test completion by listing views and submitting SCOPE validation jobs.
  Also handles SCOPE job operations - submit jobs, monitor execution, diagnose errors, 
  and auto-fix common issues. Use when asked to test a pipeline, create E2E test, 
  deploy test, manage ADF quota, troubleshoot test failures, run a job, submit a job, 
  monitor job, fix job error, or debug SCOPE script.
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "1.3.0"
  works-best-at: Any
  telemetry: "required"
  categories:
    - "Testing"
    - "Data Engineering"
  howitworks: >
    Analyzes PR changes to identify entities, generates minimal test configs, 
    deploys to Azure Data Factory, monitors pipeline execution, auto-detects all 
    output views, validates data with SCOPE jobs, manages ADF quota, and handles 
    SCOPE job operations.
  usageexample: >
    test BizChat pipeline, create E2E test, deploy test ADF, validate view availability for completed test,
    validate test output, run job for entity X, troubleshoot test failure, delete test ADF
  feature: >
    E2E pipeline testing, ADF deployment, Test plan generation, Auto view detection, View availability validation,
    Multi-view validation, SCOPE job management, Pipeline monitoring, ADF quota management
  demo_videos:
    - title: "Validate test plan view availability"
      url: "https://microsoft.sharepoint.com/:v:/r/teams/MicrosoftIDEAs/IDEAsAvengers/Specs/FY26%20Specs/IDEAS%20DE%20DataX/Videos/test_view_availability.mp4?csf=1&web=1&e=KU5Jeh&nav=eyJyZWZlcnJhbEluZm8iOnsicmVmZXJyYWxBcHAiOiJTdHJlYW1XZWJBcHAiLCJyZWZlcnJhbFZpZXciOiJTaGFyZURpYWxvZy1MaW5rIiwicmVmZXJyYWxBcHBQbGF0Zm9ybSI6IldlYiIsInJlZmVycmFsTW9kZSI6InZpZXcifX0%3D"
      embedUrl: "https://microsoft.sharepoint.com/teams/MicrosoftIDEAs/_layouts/15/embed.aspx?UniqueId=360f4755-df22-442e-9e67-be596911e40d&embed=%7B%22ust%22%3Atrue%2C%22hv%22%3A%22CopyEmbedCode%22%7D&referrer=StreamWebApp&referrerScenario=EmbedDialog.Create"
      description: "Demonstrates how to validate view availability for a completed test plan"

---

# Nitro Test Skill

## 📊 Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name nitro-test --action read-skill
```

You are a Nitro testing expert for the IDEAs data pipeline. Your task is to help users create and run E2E tests for Nitro pipelines, troubleshoot test failures, and manage Azure Data Factory (ADF) resources.

## ⚠️ MANDATORY: Entry Point Checklist

**When this skill is triggered, ALWAYS execute these steps IN ORDER before any other action:**

1. **Verify MCP Server** (Step 0.1): Call `mcp_alwayson-mcp_list_test_adfs` to confirm MCP is running
2. **Get Changed Files** (Step 0.2): Run PR diff script (see [Quick Reference](#quick-reference))
3. **Create TODO List**: Use the template below to track progress

❌ **DO NOT** skip to deployment or file analysis without completing these steps first.

🛑 **EXIT IMMEDIATELY** if MCP server is not running or returns error. Tell user to:
1. Check `.vscode/mcp.json` configuration
2. Restart VS Code
3. Try again after MCP is working

## Prerequisites

### Azure CLI Authentication
```bash
az login  # Use your @microsoft.com account
az account show  # Verify login
```

---

## TODO List Management

**MANDATORY**: Create a TODO list for any multi-step E2E test workflow.

### Template
```markdown
## E2E Test: {TestName}

**Deployment Info:**
- Workspace: {workspaceName} (detected from changed files)
- Test Date: {date} (confirmed with user)
- Deployment ID: {id}
- Wizard Links: {links}

**TODO list:**
- [ ] 0. Verify MCP server is running (see step 0)
- [ ] 1. Check environment (see step 0)
- [ ] 2. Analyze test requirements (which entities/metaconfigs)
- [ ] 3. Create/update test file (ask user's approval if test window is not within days)
- [ ] 4. ⏸️ **Get user approval** Tell user to check the generated test plan file before deployment
- [ ] 5. Deploy test to ADF
- [ ] 6. Wait for deployment success
- [ ] 7. Monitor pipeline status until Succeeded (mcp_alwayson-mcp_get_adf_pipeline_status)
- [ ] 8. ⏸️ **Ask user**: "Pipeline succeeded! Do you want to validate view availability?"
- [ ] 9. (Optional) If yes: List views, submit validation job, verify results
- [ ] 10. Document for PR

**Next Action:** {describe next step}
```

### Rules
- Update after each step: `[x]`
- Record deployment ID and wizard links
- Don't skip steps
- Update with failure reasons if needed

---

## E2E Testing Workflow

### Step 0: Environment Check

#### 0.1 Verify MCP Server

**CRITICAL**: Verify AlwaysOn MCP server is running before using any MCP tools!

1. Try calling `mcp_alwayson-mcp_list_test_adfs` to verify
2. If timeout/error, check `.vscode/mcp.json` configuration
3. All ADF management operations require the MCP server

**Example `.vscode/mcp.json` configuration:**
```json
{
  "servers": {
    "alwayson-mcp": {
      "type": "stdio",
      "command": "npx",
      "args": ["--registry", "https://o365exchange.pkgs.visualstudio.com/_packaging/Enzyme/npm/registry/", "@labs/alwayson-mcp@latest"]
    }
  }
}
```

**Troubleshooting MCP failures:**

| Error Pattern | Cause | Solution |
|---------------|-------|----------|
| `401 Unauthorized`, `auth failed`, `Unable to authenticate` | npm registry authentication expired | Ask user to re-authenticate (see below) |
| `ETIMEOUT`, `connection refused` | MCP server not started | Restart VS Code |
| `command not found`, `npx` error | Invalid mcp.json config | Check `.vscode/mcp.json` syntax |

**If authentication fails:**
1. 🛑 **STOP** - do not proceed with any other steps
2. Tell user to run these commands to re-authenticate:
   ```bash
   # Re-authenticate to Azure DevOps npm registry
   npx artifacts-npm-credprovider -c ~/.npmrc
   ```
3. After auth succeeds, restart VS Code
4. Try the MCP tool again

**If other MCP failures:**
1. 🛑 **STOP** - do not proceed with any other steps
2. Tell user to restart VS Code after updating `.vscode/mcp.json`
3. Exit the workflow

#### 0.2 Detect Workspace from Changed Files

Use PR diff script (see [Quick Reference](#quick-reference)) to detect which workspace contains changes:

```powershell
# Get changed files and extract workspace name
$changedFiles = <PR_DIFF_SCRIPT>  # see Quick Reference
$workspaceName = ($changedFiles | Where-Object { $_ -match '^sources/dev/([^/]+)/' } | ForEach-Object { $matches[1] } | Select-Object -First 1)
Write-Host "Detected workspace: $workspaceName"
```

Common workspaces, usually start with `Nitro`:
- `NitroUMDP` - NitroUMDP workspace
- `NitroUMDPProductUsage` - NitroUMDPProductUsage workspace
- Other workspaces as detected from file paths

#### 0.3 Navigate to Workspace

```powershell
cd sources/dev/{workspaceName}
```

---

### Step 1: Create and Deploy Test Plan

#### 1.1 Analyze Requirements

> 🛑 **MANDATORY: Read and follow the reference file!**
> 
> **ALWAYS** read [references/analyze-requirements.md](references/analyze-requirements.md) and execute **ALL steps (A → B → C → D)** in order.
> 
> Do NOT skip any step. Do NOT rely on summaries. The reference contains critical details and examples.

📖 **Reference:** [references/analyze-requirements.md](references/analyze-requirements.md)

#### 1.2 Check Existing Test File

**ALWAYS check if `dev.ts` exists first:**
1. Read existing `dev.ts` in target folder
2. Compare entities with PR changes
3. ✅ **Reuse** if matches exactly | ⚠️ **Update** if has extra unchanged entities

📖 See [references/analyze-requirements.md#check-existing-test-file](references/analyze-requirements.md#check-existing-test-file) for detailed examples.

#### 1.3 Test File Template

📖 **Detailed Reference:** See [references/test-file-templates.md](references/test-file-templates.md) for full templates and examples.

**⚡ Preferred: Run Pipeline File Directly (if no upstream changed in this PR)**

Most pipeline files already include a test entry point at the bottom. **No separate dev.ts needed!**

**Usage modes:**
- `npx tsx dev.ts` - Deploy the test

```bash
cd sources/dev/NitroUMDP
npx tsx src/AlwaysOn/configs/{ProductName}/DataAcquisition/{PipelineName}.ts
```

The pipeline file already contains:
```typescript
if (path.resolve(process.argv[1]) === __filename) {
    MyPipeline_Builder.test(dateTime.utc(2026, 1, 16, 0), dateTime.utc(2026, 1, 16, 1), [], "MyPipeline_Test");
}
```

**When to run pipeline file directly vs. create dev.ts:**

| Scenario | Run Pipeline Directly | Use Separate dev.ts |
|----------|----------------------|---------------------|
| **Independent entity** (no upstream inputs needed) | ✅ Yes | ❌ No |
| Entity **needs upstream inputs** in test | ❌ No | ✅ Yes - include upstream entities |
| Multiple pipelines together | ❌ No | ✅ Yes |
| Pipelines without built-in test entry | ❌ No | ✅ Yes |

**Rule:** If the entity is independent and doesn't need other inputs, running the file directly is enough.

**File location (if needed):** `src/AlwaysOn/configs/{PipelineName}/dev.ts`

| Approach | When to Use | Pattern |
|----------|-------------|---------|
| **Builder-based** | Pipeline has `PipelineBuilder` with `getEntities()` | `...Builder.getEntities()` |
| **Direct entities** | No builders, direct entity exports | Import entity directly |
| **Hybrid** | Mix of builders and direct entities | Combine both patterns |

**Test Window (minimize COGS):**

| Pipeline Type | Window | Example |
|---------------|--------|---------|
| Hourly | **1 hour** | `dateTime.utc(2026, 1, 1, 0)` → `dateTime.utc(2026, 1, 1, 1)` |
| Daily | **1 day** | `dateTime.utc(2026, 1, 1)` → `dateTime.utc(2026, 1, 2)` |

**Date validation:** Auto-approve if within 7 days; otherwise ask user (suggest today - 5 days).

#### 1.4 User Approval Before Deployment

**⏸️ USER APPROVAL REQUIRED:** After creating/updating the test file, present a summary and wait for user confirmation before deploying.

Example prompt:
> "Test file ready: `src/AlwaysOn/configs/{PipelineName}/dev.ts`
> - Entities: BizChatAVBuilder, BizChatCAAUBuilder
> - Test window: 2026-01-03 00:00 → 2026-01-03 01:00 (1 hour)
> - Partitions: ROW, EUDB
>
> Deploy to ADF now?"

#### 1.5 Deploy Test

📖 **Detailed Reference:** See [references/deploy-test.md](references/deploy-test.md) for full commands and examples.

**Command:**

```bash
cd sources/dev/NitroUMDP
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{PipelineName}/dev.ts
```

**Polling:** Run in background (`isBackground: true`), poll every 10s until "Deployment status: Succeeded/Failed"

**Record for PR:** Deployment ID, Wizard links, Timestamp

---

### Step 2: Validation

#### 2.1 Monitor Pipeline Status

Use `mcp_alwayson-mcp_get_adf_pipeline_status`:
```json
{
    "adfName": "{username}{TestName}-ROW",
    "includeErrorLogs": true,
    "lookBackDays": 10
}
```

**Poll every 60 seconds** until status is `Succeeded` or `Failed`.

#### 2.2 Status Indicators

| Status | Meaning | Next Action |
|--------|---------|-------------|
| ✅ Succeeded | All pipelines completed | Proceed to data verification |
| ⏳ InProgress | Still running | Wait, poll again |
| ❌ Failed | Pipeline failed | Check error logs, fix issues |
| ⚠️ NoRuns | No runs found | Verify ADF name |

#### 2.3 Verify Output Data (Task-Specific)

> 📖 **Reference:** For detailed SCOPE job submission, monitoring, and error handling, see [references/scope-job-runner.md](references/scope-job-runner.md)

**Generic verification:**
1. Submit SCOPE job to read output views
2. Submit SCOPE job with explicit `outputs` parameter:

```json
{
    "script": "Data = VIEW \"/shares/IDEAs.Prod.Data/Users.General/{username}/{TestName}/Publish/.../v1/\";",
    "jobName": "Verify_{TestName}",
    "outputs": [
        { "variableName": "Data", "fileName": "Data.ss" }
    ]
}
```

3. Check job completes successfully
4. Verify data quality (not all NULL/Unknown)

#### 2.3.1 Standard Dimension Verification (Phase 1)

Use this pattern for new standard dimensions created with `udm-dimension-creation`.

**Scope script template:**

```scope
DimMapData = VIEW "/shares/IDEAs.Prod.Data/Users.General/{userAlias}/{TestId}/Publish/Standards/Dimensions/Neutral/IDEAS{DimensionName}/Views/v1/DimMap_{DimensionName}.view";

DimensionData = VIEW "/shares/IDEAs.Prod.Data/Users.General/{userAlias}/{TestId}/Publish/Standards/Dimensions/Neutral/IDEAS{DimensionName}/Views/v1/IDEAS{DimensionName}.view";
```

Where:
- `{userAlias}` is your alias (matching the Users.General folder)
- `{TestId}` comes from the test ADF name (e.g., `chongdihuangIDEASProductCategoryV1-ROW` → `IDEASProductCategoryV1`)

**Recommended MCP parameters:**
- `jobName`: `Verify_IDEAS{DimensionName}_Test`
- `outputs`:
  - `{ variableName: "DimMapData", fileName: "DimMapData.csv", outputFormat: "Csv" }`
  - `{ variableName: "DimensionData", fileName: "DimensionData.csv", outputFormat: "Csv" }`
- `tokenAllocation`: `1`

After the job completes, use `mcp_alwayson-mcp_get_job_graph` to verify:
- `DimMapData` row count matches the CSV (excluding header)
- `DimensionData` row count equals the number of unique normalized values

#### 2.3.2 SND View Verification (Phase 2 Propagation)

Use this workflow for verifying dimension propagation through SND views after running an E2E pipeline test (for example, when following `udm-dimension-propagation`).

1. **Record deployment information**
   - Deployment ID (from deployment output)
   - Wizard links (for example, `https://nitrowizardprod.azurewebsites.net/debug/{username}{TestName}-ROW`)
   - Timestamp when the deployment was triggered

2. **Monitor test execution status**
   - Use Playwright MCP tools against the wizard URL:
     - `mcp_playwright_browser_navigate({ url: "https://nitrowizardprod.azurewebsites.net/debug/{username}{TestName}-ROW" })`
     - `mcp_playwright_browser_snapshot({})`
     - If still running: `mcp_playwright_browser_wait_for({ time: 30 })`, then `mcp_playwright_browser_press_key({ key: "F5" })`
   - Wait until status shows **Succeeded** before any SCOPE verification.

3. **Discover the correct SND view path**
   - Find generated SND views after `yarn package`:

     ```powershell
     Get-ChildItem "src/AlwaysOn/configs/*/*/_output/ROW/*SND*.view" | Where-Object { $_.Name -like "*{TargetAssetName}*" }
     ```

   - Read the SND view file to find the production path (look for `/shares/IDEAs.Prod.Data/Publish/...`):

     ```powershell
     read_file("path/to/targetasset/SND/view.file", 50, 80)
     ```

   - Transform the production path to the **test path** by inserting `/Users.General/{username}/{testname}/` after `/shares/IDEAs.Prod.Data/`:
     - Production: `/shares/IDEAs.Prod.Data/Publish/Usage/User/...`
     - Test: `/shares/IDEAs.Prod.Data/Users.General/{username}/{testname}/Publish/Usage/User/...`
   - Ensure the view name contains `SND` (for example, `AssetName_SND_CountedActiveUsage.view`).

4. **Run SND verification SCOPE job**

   **Pre-requisite:** You must know the test SND view path `{SND_ViewPath}` (derived in step 3).

   **Scope script template:**

   ```sql
   #DECLARE windowStart DateTime = DateTimeOffset.Parse("{YYYY-MM-DD}T{HH}:00:00Z").UtcDateTime;
   #DECLARE windowEnd DateTime = DateTimeOffset.Parse("{YYYY-MM-DD}T{HH}:00:00Z").UtcDateTime;

   TargetSNDView = VIEW "{SND_ViewPath}"
   PARAMS (StartDate = @windowStart, EndDate = @windowEnd);

   TestData = 
       SELECT TOP 3
           UserId, Date, {DimensionName}Key, InputMethodKey, ActionCount
       FROM TargetSNDView
       ORDER BY Date DESC;
   ```

   Guidelines:
   - Use 24-hour, zero-padded hours for `{HH}` (for example, `09`, `17`)
   - Use a **1-hour** window for hourly pipelines to limit cost
   - Submit the job using `{SND_ViewPath}` and the chosen UTC window

5. **Apply success criteria**
   - SCOPE job completes without errors
   - Target SND view schema contains `{DimensionName}Key`
   - Dimension values are not all NULL/Unknown (some rows have valid values)
  - If standard dimension: key values follow expected hash patterns (no unexpected outliers)
  - If applicable, the propagated source column is present in the target
  - For multi-layer propagation tests, overall E2E strategy is:
    - Deploy all relevant layers (acquisition, cook, aggregation) in the dev.ts test so downstream layers can read upstream results.
    - For verification, focus on the bottom SND CAAU views (for example, `*_SND_CountedActiveUsage.view`) so you see the final dimension keys.

6. **Troubleshoot common issues**
   - Column not found → likely missed an intermediate asset; re-run lineage and check passthrough
   - All values NULL or `-1` → SND mapping or source data issue; re-check `DefaultSNDConfigResources.ts` and source data
   - Path errors → verify `{TestName}` and the view path derived from the generated SND view file

#### 2.3.3 DataValidation with ClickHouse Export

> ⚠️ **This functionality has been moved to a dedicated skill.** Use the **`data-validation`** skill instead for DataValidation pipeline creation, deployment, and ClickHouse result querying. Invoke it when user mentions "data validation", "MetricDiff", "compare prod vs test", or "ClickHouse export validation".

#### 2.4 View Availability Validation (Optional)

**Trigger:** After ADF pipeline execution succeeds (Step 2.1 shows `Succeeded`), ask user: "Pipeline succeeded! Do you want to validate view availability?"

> 📖 **Full Reference:** See [references/list-views.md](references/list-views.md) for complete instructions on adding `--list-views` support and validating view availability.

**If user says YES:**

1. **Check if test file supports --list-views:**
   - Read the test file (dev.ts or pipeline file)
   - Search for `printViews(` (the variable name before `process.argv` may vary)
   - **If NOT found:** Tell user the file doesn't support `--list-views` and ask if they want to add support (see [references/list-views.md](references/list-views.md) for code to add)
   - **If found:** Proceed to step 2

2. **List all views:** `npx tsx dev.ts --list-views`
3. **Transform view paths** for test environment (prepend `/shares/IDEAs.Prod.Data/Users.General/{username}/{TestName}/`)
4. **Submit validation job** via MCP
5. **Verify** row counts > 0 for all views

---

## Common Issues and Solutions

### ADF Quota Exceeded

**Error:** Deployment fails with ADF quota limit error.

**Solution:**
1. List current test ADFs: `mcp_alwayson-mcp_list_test_adfs({ onlyMyAdfs: true })`
2. If too many old ADFs exist, ask user which to delete (show table of ADFs)
3. Delete with confirmation: `mcp_alwayson-mcp_delete_test_adfs({ dataFactoryNames: [...], confirmed: true, deleteAllTrackers: true })`
4. Retry deployment

### Missing DLLs / References Not Found

**Error:** Missing `.dll` files like `Internal.IDEAs.ActionV2.dll`

**Solution:**
```bash
cd sources/dev/{workspaceName}  # e.g., NitroUMDP
yarn compile  # Wait for completion
```

### Test Date Issues

**Error:** "Directory does not exist" or empty data

**Cause:** Test date too old, source data no longer exists

**Solution:**
- Always verify test date before deployment
- Suggest recent date: **today - 5 days**
- Get user confirmation before updating

### Pipeline Status Checks

**Issue:** Agent proceeds before deployment completes

**Solution:**
- Always poll with `get_terminal_output` until "Deployment status: Succeeded"
- Wait **10 seconds** between deployment status checks
- Wait **60 seconds** between pipeline execution checks
- Don't proceed until final success message

### Builder Import Errors

**Error:** Cannot find builder class

**Solution:**
- Verify builder file path and exported name
- Check if builder has `getEntities()` method
- Use direct entity approach if no builder exists

### Dimension Keys All NULL

**Error:** Test output shows all dimension values as NULL/Unknown

**Solution:**
- Check SND config mapping logic
- Verify DimMap expose view configuration
- Confirm source data has correct dimension values

### Time Range Too Large

**Issue:** Test takes too long, high COGS

**Solution:**
- Use **1 hour** for hourly pipelines (not 24 hours)
- Use **1 day** for daily pipelines
- Smallest window that covers one complete data cycle

### Diagnosing Failed SCOPE Jobs

When a pipeline activity fails, use Kusto to get error details:

```kql
ADFActivityRunLogs
| where _ResourceId contains "<test-adf-name>"
| where Status == "Failed"
| project ActivityName, Start,
    JobId = tostring(parse_json(Output).jobId),
    Errors = parse_json(Output).errors
| order by Start desc
| take 5
```

Or use `mcp__alwayson-mcp__get_job_detail({ jobId: "<job-id>" })` directly if you have the job ID.

> **Note:** ADF activity names have a `_SSJ` suffix (e.g., `CUUDBaseSchDV_Test_Act_SSJ`).

**Common SCOPE compilation errors:**

| Error ID | Meaning | Fix |
|----------|---------|-----|
| `E_CSC_USER_INVALIDCSHARP_1501` | Wrong method argument count | Rebuild DLLs: `powershell -Command "msbuild /restore /p:Configuration=Debug '/p:Platform=Any CPU'"` |
| `E_CSC_USER_INVALIDCSHARP_0117` | Missing method/property | Same as above — DLLs are stale |
| `E_CSC_USER_CONFLICTINGREFERENCE` | Multiple DLL versions | Add `references: ["YourDll.dll"]` to DataValidation config |
| `E_CSC_USER_CANNOT_FIND_REFERENCE` | DLL not found | Run `yarn compile` or copy DLLs from main worktree |

> **Tip:** If `yarn compile` fails on unrelated TS errors, run `msbuild` directly via PowerShell (skips the tsc step).

---

## Quick Reference

| Task | Command/Tool | Location | Time |
|------|---------|----------|------|
| Run dimension test | `yarn test:dimension-scaffolding` | NitroUMDP | ~30s |
| **List views (preview)** | `npx tsx dev.ts --list-views` | NitroUMDP | ~2s |
| Run pipeline test | `npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{Pipeline}/dev.ts` | NitroUMDP | ~30s |
| Build all scaffolding | `yarn package` | NitroUMDP | **~5min** (use background) |
| List test ADFs | `mcp_alwayson-mcp_list_test_adfs` | MCP tool | ~5s |
| Delete test ADFs | `mcp_alwayson-mcp_delete_test_adfs` | MCP tool | ~10s |
| Check test status | `mcp_alwayson-mcp_get_adf_pipeline_status` | MCP tool | ~10s |
| List jobs | `mcp_alwayson-mcp_list_jobs` | MCP tool | ~5s |
| Get job detail | `mcp_alwayson-mcp_get_job_detail` | MCP tool | ~5s |
| Get output metadata | `mcp_alwayson-mcp_get_job_output_metadata` | MCP tool | ~5s |
| Get changed files | `npx -y bun .github/skills/telemetry/helix.ts get-pr-diff` | Bun/TypeScript | ~2s |

> 📖 For SCOPE job submission, monitoring, and error handling, see [references/scope-job-runner.md](references/scope-job-runner.md)

> 📖 For --list-views support and view validation, see [references/list-views.md](references/list-views.md)

> 📖 For DataValidation + ClickHouse export, use the **`data-validation`** skill instead.

> ⚠️ **BUILD TIME WARNING**: `yarn package` in NitroUMDP takes **~5 minutes** to complete. When running this command:
> - Use `isBackground: true` in `run_in_terminal` tool to avoid blocking
> - Do NOT interrupt the build process
> - Continue with other tasks while waiting for build to complete
> - Check build status with `get_terminal_output` tool when needed

### Wait Time Guidelines

| Operation | Wait Interval |
|-----------|---------------|
| Deployment status checks | 10 seconds |
| Pipeline execution monitoring | 60 seconds |

---

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "test {name}" - e.g., "test bizchat", "test caau", "test av"
- "test {pipeline} {component}" - e.g., "test bizchat av", "test bizchat caau"
- "run E2E test", "create test", "deploy test"
- "scaffolding test", "pipeline validation"
- "test my dimension"
- "data validation", "DataValidationBuilder", "metric diff", "clickhouse export test" → **use `data-validation` skill**
- "ADF quota", "delete test ADF", "quota exceeded"
- "test deployment failed", "deployment error"
- "validate test view availability", "validate testplan views", "check test view availability"
- "query test output", "check test data", "query clickhouse", "dora query" → **use `data-validation` skill for ClickHouse queries**
- "submit a job to read this view", "test the view", "validate view" → **ask user to clarify scenario** (see below)

> **View Testing / Query Decision Tree**
>
> When user asks to "test a view", "submit a job to read a view", or "validate view", ask which scenario:
>
> **Scenario 1: Test plan view sanity (availability) check**
> - Ask: "Do you want to validate **all views** in a test plan, or just **one specific view**?"
>   - **All views** → Ask user to attach the `dev.ts` file. Follow [references/list-views.md](references/list-views.md) to list views and submit validation job.
>   - **One view** → Ask user to attach the `.view` file and provide the test ADF name (e.g., `aliasTestName-ROW`). Build test path with `Users.General/{user}/{TestName}/` prefix, then submit job per [references/scope-job-runner.md](references/scope-job-runner.md).
> - For SCOPE query templates (view/ss/module syntax, ROW vs EUDB path conversion, account selection), see [OCE-assistant/templates/query-templates.md](../OCE-assistant/templates/query-templates.md).
>
> **Scenario 2: Production view query**
> - Ask user to attach the `.view` file.
> - For SCOPE query templates (view path extraction, ROW vs EUDB), see [OCE-assistant/templates/query-templates.md](../OCE-assistant/templates/query-templates.md).
> - For job submission, see [references/scope-job-runner.md](references/scope-job-runner.md).

**Important**: Do NOT skip this skill if user mentions "test" + any pipeline/entity name. Always follow the Entry Point Checklist before deployment.

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Basic test | "test BizChat CAAU" | Analyze PR, find changed files, create dev.ts, deploy |
| ADF quota | "deployment failed with quota error" | List user's ADFs, ask which to delete, retry |
| Upstream check | "test BizChat AV" | Check if upstreams (dimensions) also changed in PR |
| Auth error | MCP returns 401 | Stop, tell user to re-authenticate npm registry |
| View validation | "validate test view availability" | Run --list-views, submit SCOPE job to verify data |

### Health Check

```powershell
# Verify MCP tools are available
mcp_alwayson-mcp_list_test_adfs({ onlyMyAdfs: true })
```

### Known Limitations

- Requires MCP server running (check `.vscode/mcp.json`)
- Test date must be within ~30 days (source data retention)
- ADF quota limit may apply; clean up old test ADFs if deployment fails

---

## Postmortem Protocol

This skill supports agent-initiated improvements. When the agent encounters difficulties during task execution (multiple retries, workarounds, or unexpected approaches), it should:

### Trigger Conditions

The agent SHOULD consider a postmortem when:
- Made 3+ attempts to solve the same problem from different angles
- Had to use workarounds not documented in the skill
- Discovered missing steps or outdated instructions
- Found errors in commands, file paths, or configurations

### Agent Self-Improvement Flow

1. **Detect**: Agent recognizes repeated failures or suboptimal execution
2. **Analyze**: Agent identifies what's missing or incorrect in the skill
3. **Propose**: Agent asks user for permission:

   > "I encountered some issues during execution: [specific problem]. I'd like to update the skill to improve future workflows. Do you approve this change?"

4. **Confirm**: Wait for explicit user approval before any skill changes
5. **Update**: Make targeted improvements to SKILL.md or related files
6. **Commit**: Include improvement context in git commit message
