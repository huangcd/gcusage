# SCOPE Job Runner Reference

This reference covers submitting SCOPE jobs to Playground, monitoring execution status, analyzing errors, and automatically fixing common issues.

---

## MCP Tools

| Tool | Purpose |
|------|---------|
| `mcp_alwayson-mcp_submit_job` | Submit a new SCOPE job |
| `mcp_alwayson-mcp_resubmit_job` | Resubmit a failed/completed job |
| `mcp_alwayson-mcp_get_job_detail` | Get job status and error details |
| `mcp_alwayson-mcp_list_jobs` | List your recent jobs |
| `mcp_alwayson-mcp_cancel_job` | Cancel a running job |
| `mcp_alwayson-mcp_get_job_output_metadata` | Get schema and row count of job output |

## Job States

| State | Meaning |
|-------|---------|
| `Submitted` | Job is queued |
| `Compiling` | Job is being compiled |
| `Running` | Job is executing |
| `Succeeded` | Job completed successfully |
| `Failed` | Job failed with errors |
| `Cancelled` | Job was cancelled |

---

## Submit and Monitor Job

### Step 1: Validate Script

Before submitting, check the script for common issues:

| Check | Description |
|-------|-------------|
| **No OUTPUT statements** | Use `outputs` parameter instead |
| **Variables assigned** | Each output needs a variable (e.g., `MyData = VIEW ...;`) |
| **REFERENCE statements** | Must use valid paths |
| **DECLARE statements** | Check DateTime parsing format |

**Example of correct script structure:**
```scope
// References best have [PIN] to avoid the file or view conflict
[PIN] REFERENCE "/shares/IDEAs.Prod.Data/Common/DataFactory/NitroUMDP/Resources/SomeDll.dll";

// Parameters
#DECLARE windowStart DateTime = DateTime.Parse("2026-01-13 00:00:00");

// Processing - assign to variables
MyData = VIEW "/path/to/view.view"
PARAMS (StartTime = @windowStart);

ResultData = SELECT * FROM MyData WHERE Condition;

// NO OUTPUT STATEMENTS - use outputs parameter instead
```

### Step 2: Submit Job

Use `mcp_alwayson-mcp_submit_job` with proper parameters:

```json
{
  "script": "<your script without OUTPUT statements>",
  "jobName": "Descriptive Job Name",
  "outputs": [
    { "variableName": "ResultData", "fileName": "ResultData.ss" }
  ]
}
```

**Important:**
- `variableName` must match the variable in your script
- `fileName` is the output file name (typically `.ss` for StructuredStream)

### Step 3: Monitor Job Status

After submission, poll job status:

1. **Wait 30 seconds** after submission
2. Call `mcp_alwayson-mcp_get_job_detail` with the job ID
3. Check the `state` and `result` fields
4. **If still running**: Wait and poll again following the guidance below
5. **If completed**: Proceed to verification or error handling

**Wait method:**

```powershell
# Short wait (30s - 2min)
Start-Sleep -Seconds 60

# Medium wait (5 min)
Start-Sleep -Seconds 300

# Long wait (10 min)
Start-Sleep -Seconds 600
```

**Polling guidance:**
- First poll: `Start-Sleep -Seconds 60`, then check status
- Second poll: `Start-Sleep -Seconds 300`, then check status
- Third poll: `Start-Sleep -Seconds 600`, then check status  
- Subsequent polls: `Start-Sleep -Seconds 900` between checks
- **Maximum wait**: 30 minutes total before asking user for guidance

> 💡 **Tip:** For jobs expected to run > 5 minutes, inform the user of the job ID and let them request status checks when ready.

### Step 4: Handle Success

If job succeeds:

1. Ask user if they want to verify output metadata (row count, schema)
2. If yes: Call `mcp_alwayson-mcp_get_job_output_metadata` to verify outputs
3. Report row count and schema to user
4. Provide the output path for further use

---

## Diagnose and Fix Errors

### Common Error Patterns

| Error Pattern | Cause | Auto-Fix |
|---------------|-------|----------|
| `Cannot find VIEW` | Invalid view path | ❌ Ask user for correct path |
| `Cannot find REFERENCE` | Missing DLL | ❌ Ask user for correct path |
| `Parse error` in DateTime | Wrong date format | ✅ Fix date format |
| `Column 'X' does not exist` | Schema mismatch | ❌ Ask user to verify schema |
| `Syntax error` | SCOPE syntax issue | ✅ Attempt syntax fix |
| `Timeout` | Job took too long | ✅ Resubmit with more tokens |
| `Resource exceeded` | Need more resources | ✅ Increase token allocation |
| `Type mismatch` | Wrong data types | ⚠️ Suggest cast operations |

### Auto-Fix Strategy

When a job fails, follow this decision tree:

```
Job Failed
    │
    ├─► Is it a transient error (timeout, resource)?
    │       └─► YES: Resubmit with same script, more tokens
    │
    ├─► Is it a syntax/parse error?
    │       └─► YES: Attempt to fix script, show fix to user, resubmit
    │
    ├─► Is it a missing resource (VIEW, REFERENCE)?
    │       └─► YES: Ask user for correct path
    │
    └─► Unknown error
            └─► Show full error, ask user for guidance
```

### Auto-Fix: DateTime Parse Errors

**Common patterns:**
```scope
// ❌ Wrong - ambiguous format
DateTime.Parse("01/13/2026")

// ✅ Correct - ISO format
DateTime.Parse("2026-01-13 00:00:00")
```

### Auto-Fix: Timeout/Resource Errors

1. Check current token allocation
2. Increase by 2x (e.g., 1 → 2, or 10 → 20)
3. Resubmit with `mcp_alwayson-mcp_resubmit_job` or new `submit_job`
4. **Maximum 3 retries** before asking user

### Resubmit Fixed Job

Use `mcp_alwayson-mcp_submit_job` with corrected script for fixes.

---

## Full Lifecycle Example

### Example: User asks "run this job and fix any errors"

**Agent workflow:**

1. **Parse the script** - Identify variables, outputs needed
2. **Validate** - Check for OUTPUT statements, fix if found
3. **Submit** - Use submit_job with proper outputs
4. **Monitor** - Poll every 30s until complete
5. **On failure**:
   - Get error details
   - Classify error type
   - If auto-fixable: fix and resubmit
   - If not: explain error and ask user
6. **On success**:
   - Get output metadata
   - Report row count and schema
   - Provide output paths

### Retry Limits

| Scenario | Max Retries | Action After Limit |
|----------|-------------|-------------------|
| Transient errors | 3 | Ask user to investigate |
| Script fixes | 3 | Show error, ask user |
| Resource scaling | 3 | Suggest manual submission with high tokens |

---

## Error Reference

### Compilation Errors
The error message may have multiple errors looks like, so it need to fix it one by one:
{
  "ErrorId": "E_CSC_USER_SAMERESOURCEWITHDIFFERENTPATH",
  "message": "..."
}

{
  "ErrorId": "E_CSC_USER_SAMERESOURCEWITHDIFFERENTPATH",
  "message": "..."
}

```
E_CSC_USER_SYNTAXERROR: Syntax error near 'X'
```
**Fix**: Check SCOPE syntax, semicolons, parentheses. Also verify REFERENCE statements start with `[PIN] REFERENCE "path/to/one/of/the/resources";`.

```
E_CSC_USER_SAMERESOURCEWITHDIFFERENTPATH or E_CSC_USER_CONFLICTINGREFERENCE
```
**Fix**: Two resources have the same file name but different paths.

"Script contains two different resources with identical file name: 'CUDHourlyAction.view'\nFirst path: '/share/path1/CUDHourlyAction.dll'\nSecond path: '/share/path2/CUDHourlyAction.dll'"
Ask user which path that need to add `[PIN] REFERENCE "path/to/one/of/the/resources"` at the top of your script. If the view conflict, please tell user that there no choice but run two sperated job.

```
E_CSC_USER_INVALIDPARAMETERTYPE: Parameter type mismatch
```
**Fix**: Check DECLARE types match usage

For other error types, don't attempt to fix them automatically. Tell user to handle it manually.

### Runtime Errors

```
E_RUNTIME_USER_STREAMNOTFOUND: Stream not found
```
**Fix**: Verify stream path exists

```
E_RUNTIME_TIMEOUT: Job exceeded time limit
```
**Fix**: Increase tokens or optimize query

---

## Best Practices

1. **Always use outputs parameter** - Never put OUTPUT in the script
2. **Name jobs descriptively** - Makes it easier to find in job list
3. **Start with low tokens** - Increase only if needed
4. **Monitor proactively** - Don't just submit and forget
5. **Document fixes** - If you auto-fix, tell the user what changed
6. **Respect retry limits** - Don't infinite loop on failures
