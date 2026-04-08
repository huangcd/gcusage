---
name: flow-control
description: >
  Rollback capabilities specifically for multi-step Agent Skill workflows that involve both
  code changes AND infrastructure operations (ADF deployments, tracker creation, pipeline runs).
  NOT for simple git reverts or single-file undos — use git directly for those.
  USE WHEN user says: 'rollback workflow', 'undo multi-step deployment', 'recover from failed
  skill execution', 'transactional rollback', or needs to undo a complex sequence of code +
  infrastructure changes made by an agent skill.
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "1.0.0"
  works-best-at: https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP
  telemetry: "required"
  categories:
    - "Operations"
  howitworks: >
    Provides rollback mechanisms for complex workflows through transaction logging, 
    state checkpointing, and automated recovery procedures for both code changes 
    and infrastructure operations.
  usageexample: >
    rollback dimension changes, undo pipeline deployment, 
    recover from failed workflow, revert infrastructure changes
  feature: >
    Transaction rollback, State management, Recovery mechanisms, 
    Multi-step workflow control, Infrastructure rollback
---

# Flow Control Skill

## 📊 Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name flow-control --action read-skill
```

## Overview

Provides comprehensive rollback capabilities for multi-step workflows, covering both code-level and infrastructure-level operations. This skill can be integrated into other skills to provide transactional guarantees and recovery mechanisms.

## ⚠️ CRITICAL: Complete Rollback Strategy

**ALWAYS DO BOTH: Code + Infrastructure Rollbacks**

When performing phase rollbacks, you MUST execute BOTH operations for complete state consistency:

1. **Code Rollback First** - Reset git repository to target phase state using `rollback-code.ps1`
2. **Infrastructure Rollback Second** - Clean up Azure deployments and resources using `rollback-infra.ps1`

**Why Both Are Required:**
- Code rollback alone leaves orphaned Azure resources consuming quota
- Infrastructure rollback alone leaves inconsistent file states  
- Phase integrity requires complete state consistency

**Example Complete Rollback:**
```bash
# 1. Code rollback to Phase 3
npx -y bun .github/skills/telemetry/helix.ts rollback-code --type "commit" --target "649fcd029" --force

# 2. Infrastructure cleanup
npx -y bun .github/skills/telemetry/helix.ts rollback-infra --type "adf" --target "a3e70d9d-0bc2-498f-84b1-740f05e2137c" --force
```

## Core Capabilities

### 1. Code-Level Rollbacks
- Git-based commit rollbacks (full reset to specific commit)
- Build artifact cleanup
- Generated file restoration
- Configuration reverting

### 2. Infrastructure-Level Rollbacks
- Test Azure Data Factory deletion
- Background job cancellation
- Deployment resource cleanup
- Test data cleanup

### 3. Transaction Management
- State checkpoint creation
- Rollback point tracking
- Change log maintenance
- Recovery verification

## Usage Patterns

### Integration with Other Skills

```markdown
# In your skill's TODO template:
- [ ] **X.Y** Perform operation
  - **📝 Change Log**: {description}
  - **🔙 Rollback**: Use `flow-control` skill → `{rollback-type}` → `{specific-command}`
  - **💾 Checkpoint**: Update checkpoint to `X.Y`
```

### Standalone Usage

When user requests rollback operations:
- "rollback to phase X"
- "cancel the deployment" 
- "delete test ADF"
- "undo last changes"

## Rollback Types

### 1. Code Rollbacks (`code-rollback`)

#### Full Rollback
```powershell
# Reset all uncommitted changes
git checkout .
# ⚠️ WARNING: git clean -fd removes ALL untracked files and directories
# Use 'git clean -fdn' to preview what will be deleted first
git clean -fd

# ⚠️ WARNING: This operation is destructive and will permanently discard uncommitted changes
# Cannot be undone without reflog recovery
# Reset to specific commit
git reset --hard {commit-hash}
```

#### Build Artifact Cleanup
```powershell
# Clean TypeScript build
yarn clean
rm -rf lib/

# Clean package outputs
git clean -fd src/AlwaysOn/configs/*/*/_output/
```

### 2. Infrastructure Rollbacks (`infra-rollback`)

#### ADF Deletion
```javascript
// Using MCP AlwaysOn tools
await mcp_alwayson_delete_test_adfs({
  dataFactoryNames: ["{TestName}-ROW", "{TestName}-EUDB"],
  confirmed: true
});
```

#### Job Cancellation
```javascript
// Cancel running SCOPE jobs
await mcp_alwayson_cancel_job({
  jobId: "{job-id}",
  account: "ideas-ppe-c14"
});

// Check job status before cancellation
await mcp_alwayson_get_job_status({
  jobId: "{job-id}",
  account: "ideas-ppe-c14"
});
```

#### Deployment Cleanup
```powershell
# Clean deployment artifacts
Remove-Item -Recurse -Force ".tmp/{TestName}*"

# Reset deployment state files
git checkout HEAD -- ".tmp/deployments/"
```

## Command Interface

### Direct Commands

```bash
# Quick rollback commands
npx -y bun .github/skills/telemetry/helix.ts rollback-code --type "full|phase" --target "{pattern|phase}"
npx -y bun .github/skills/telemetry/helix.ts rollback-infra --type "adf|job|deployment" --target "{resource-id}"
```

## Recovery Verification

### Post-Rollback Checks

```powershell
# Verify git state
git status --porcelain
git log -1 --oneline

# Verify build state
yarn build --dry-run

# Verify infrastructure state
# (Check ADF deletion, job cancellation status)
```

### Integrity Validation

```powershell
# Check for orphaned resources
.\scripts\check-orphaned-resources.ps1

# Validate TODO state consistency
.\scripts\validate-todo-state.ps1 -TodoFile "{path}"

# Verify checkpoint integrity  
.\scripts\verify-checkpoint.ps1 -Checkpoint "{phase.step}"
```

## Integration Examples

### In UDM Dimension Propagation

```markdown
- [ ] **4.5** Deploy test ADF:
  - Deploy: `npx cross-env NODE_ENV=dev_on_demand tsx {config}`
  - Record: Deployment ID `{id}`, Test names `{TestName}-ROW`, `{TestName}-EUDB`
  - **📝 Change Log**: Test ADF deployed: `{TestName}-ROW`, `{TestName}-EUDB`
  - **🔙 Rollback**: Use `flow-control` skill → `npx -y bun .github/skills/telemetry/helix.ts rollback-infra --type adf --target "{TestName}-ROW,{TestName}-EUDB"`
  
- [ ] **5.2** Submit SCOPE verification job:
  - Job: `mcp_alwayson_submit_job({script, outputs})`  
  - Record: Job ID `{job-id}`
  - **📝 Change Log**: SCOPE job submitted: `{job-id}`
  - **🔙 Rollback**: Use `flow-control` skill → `npx -y bun .github/skills/telemetry/helix.ts rollback-infra --type job --target "{job-id}"`
```

### In Other Skills

```markdown
# For any skill that creates temporary resources
- **🔙 Rollback**: Use `flow-control` skill:
  - Code changes: `helix.ts rollback-code --type {type} --target "{files}"`
  - Infrastructure: `helix.ts rollback-infra --type {type} --target "{resource}"`
```

## Error Handling

### Rollback Failures

If rollback operations fail:

1. **Git Rollback Failures**: Use `git reflog` to find safe restore point
2. **ADF Deletion Failures**: Check permissions, resource locks, or force delete
3. **Job Cancellation Failures**: Check if job already completed

### Recovery from Failed Rollback

```powershell
# Emergency recovery procedures
git reflog --all
git reset --hard {safe-commit}

# Force resource cleanup
.\scripts\force-cleanup.ps1 -ResourceType "{type}" -Force
```

## Best Practices

1. **Always verify before rollback**: Check current state and impact
2. **Use checkpoints**: Create git commits before major operations  
3. **Log rollback actions**: Record what was rolled back for audit trail
4. **Verify after rollback**: Ensure system is in expected state
5. **Gradual rollback**: Start with least disruptive rollbacks first

## Testing Rollback Operations

```powershell
# Test rollback scripts without actual execution
.\scripts\rollback-code.ps1 -DryRun -Type "phase" -Target "3"
.\scripts\rollback-infra.ps1 -DryRun -Type "adf" -Target "TestADF-ROW"

# Verify rollback success criteria
.\scripts\test-rollback-scenarios.ps1
```

---

## Improvement Log

- **2026-01-16**: Initial skill creation with comprehensive rollback capabilities
- *Future improvements will be logged here*