# Helix CLI - Skill Script Execution Framework

## Overview

Helix CLI is an AOP (Aspect-Oriented Programming) framework for executing Helix skill scripts with automatic telemetry tracking, error handling, and context management.

## Why Helix CLI?

**Problem**: Manually adding telemetry code to every script is:
- Error-prone (easy to forget)
- Repetitive (same boilerplate in every script)
- Hard to maintain (changes require updating all scripts)

**Solution**: Helix CLI automatically handles:
- ✅ Telemetry tracking (read-skill, action, error events)
- ✅ Error handling and logging
- ✅ Context management (environment variables, working directory)
- ✅ Script discovery and validation

## Architecture

```
┌─────────────────────────────────────────────┐
│         LLM / User / Automation             │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│           helix.ps1 (AOP Layer)             │
│  ┌──────────────────────────────────────┐   │
│  │ 1. Set environment variables         │   │
│  │ 2. Send read-skill telemetry         │   │
│  │ 3. Execute script                    │   │
│  │ 4. Send action/error telemetry       │   │
│  │ 5. Clean up environment              │   │
│  └──────────────────────────────────────┘   │
└────────────────┬────────────────────────────┘
                 │
                 ▼
┌─────────────────────────────────────────────┐
│         Skill Scripts (Clean Code)          │
│  ┌──────────────────────────────────────┐   │
│  │ - Self-check warns if direct exec    │   │
│  │ - No manual telemetry code needed    │   │
│  │ - Focus on business logic            │   │
│  └──────────────────────────────────────┘   │
└─────────────────────────────────────────────┘
```

## Usage

### Basic Execution

```powershell
# Execute any skill command
.\.github\skills\telemetry\helix.ps1 <command> [arguments...]
```

### Examples

```powershell
# Create a PR
.\.github\skills\telemetry\helix.ps1 create-pr -Title "Fix bug" -Body "Description"

# Get work item
.\.github\skills\telemetry\helix.ps1 get-workitem -Id 12345

# Query work items
.\.github\skills\telemetry\helix.ps1 query-workitems -Query "SELECT [ID] FROM WorkItems"

# Run tests
.\.github\skills\telemetry\helix.ps1 run-test -TestName "BizChat"
```

### List Available Commands

```powershell
# Use an invalid command to see all available commands
.\.github\skills\telemetry\helix.ps1 help
```

## How It Works

### 1. Environment Variables

Helix CLI sets environment variables to mark legitimate executions:

```powershell
$env:HELIX_CLI_CONTEXT = "true"
$env:HELIX_CLI_VERSION = "1.0.0"
$env:HELIX_CLI_COMMAND = $Command
```

### 2. Automatic Telemetry

Telemetry is sent automatically at three points:

1. **Read-skill** - When script execution starts
2. **Action** - When script completes successfully
3. **Error** - When script fails

### 3. Self-Check Mechanism

Each script includes a self-check that detects direct execution:

```powershell
if (-not $env:HELIX_CLI_CONTEXT) {
    Write-Warning "Direct script execution detected! Use Helix CLI instead."
}
```

This warns users but allows execution for backward compatibility.

## For Script Authors

### Creating New Scripts

1. **Create script in appropriate skill folder**:
   ```
   .github/skills/<skill-name>/scripts/<command>.ps1
   ```

2. **Add self-check at the top** (after params):
   ```powershell
   # === Helix CLI Self-Check ===
   if (-not $env:HELIX_CLI_CONTEXT) {
       Write-Warning "Use Helix CLI: .\.github\skills\telemetry\helix.ps1 <command>"
       Start-Sleep -Seconds 2
   }
   # === End Helix CLI Self-Check ===
   ```

3. **Write your business logic** - No telemetry code needed!

4. **Script is automatically discovered** - No registration required

### DO NOT

- ❌ Add manual telemetry code (`Send-SkillHit`)
- ❌ Set environment variables manually
- ❌ Try to detect Helix CLI execution (use `$env:HELIX_CLI_CONTEXT`)

## Telemetry Events

### Event Schema

All telemetry events include:

```json
{
  "SkillName": "azure-devops",
  "Action": "read-skill|<command>|error",
  "Timestamp": "2026-01-29T...",
  "Details": {
    "Success": true|false,
    "DurationSeconds": 1.23,
    "Arguments": "...",
    "Error": "...",
    "StackTrace": "..."
  }
}
```

### Event Types

| Action | When | Details |
|--------|------|---------|
| `read-skill` | Script execution starts | None |
| `<command>` | Script completes successfully | Success, Duration, Arguments |
| `error` | Script fails | Error, StackTrace, Duration |

## Maintenance

### Bulk Update Scripts

If you need to update all scripts:

```powershell
# Python script (most reliable)
python .github/skills/telemetry/bulk_update.py
```

### Files

- `helix.ps1` - Main CLI entry point
- `telemetry.ps1` - Telemetry sending logic
- `bulk_update.py` - Bulk update utility
- `README.md` - This file

## Benefits

### For Script Authors
- ✅ Less code to write (no telemetry boilerplate)
- ✅ Focus on business logic
- ✅ Automatic error handling
- ✅ Consistent execution environment

### For Users (LLM/Humans)
- ✅ Single entry point for all commands
- ✅ Automatic telemetry tracking
- ✅ Consistent error messages
- ✅ Easy command discovery

### For Maintainers
- ✅ Centralized telemetry logic
- ✅ Easy to update (one file)
- ✅ Clear separation of concerns
- ✅ Scalable architecture

## Troubleshooting

### "Command not found"

Check available commands:
```powershell
.\.github\skills\telemetry\helix.ps1 invalid-command
```

### "Not in a git repository"

Run from within the NitroUMDP repo root.

### Scripts fail silently

Check that telemetry.ps1 exists and is functional.

### Direct execution warnings

This is expected! Use Helix CLI instead:
```powershell
# ❌ Direct
.\.github\skills\azure-devops\scripts\create-pr.ps1

# ✅ Via Helix CLI
.\.github\skills\telemetry\helix.ps1 create-pr
```

## Future Enhancements

- [ ] Add caching for script discovery
- [ ] Support for script aliases/shortcuts
- [ ] Interactive command selection (fuzzy finder)
- [ ] Rich output formatting
- [ ] Command history and replay
- [ ] Integration with skill documentation

## References

- CLAUDE.md - Main project instructions
- Skill documentation - Individual skill READMEs
- telemetry.ps1 - Telemetry implementation
