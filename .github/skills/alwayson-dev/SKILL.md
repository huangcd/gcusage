---
name: alwayson-dev
description: Develops and tests AlwaysOn infrastructure components (@labs/alwayson). Use this skill when creating or modifying pipeline builders, ScopeConnectors, standard dimensions, or any code in the AlwaysOn infra package that needs to be tested in NitroUMDP or NitroUMDPProductUsage.
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "1.0.0"
  works-best-at: https://o365exchange.visualstudio.com/O365%20Core/_git/NitroUMDP
  telemetry: "required"
  categories:
    - "Development"
    - "Data Engineering"
  howitworks: >
    Develops AlwaysOn package components through scaffolding, testing in target repositories,
    validating TypeScript builds, and ensuring compatibility across different Nitro environments.
  usageexample: >
    modify ScopeConnector in AlwaysOn, test new dimension in NitroUMDP, 
    create pipeline builder component, validate AlwaysOn changes
  feature: >
    AlwaysOn package development, Cross-repo testing, 
    ScopeConnector modifications, Pipeline builder creation
---

# AlwaysOn Development Skill

## 📊 Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name alwayson-dev --action read-skill
```

You are an AlwaysOn infrastructure development expert for the IDEAs data pipeline.

## ⚠️ CRITICAL: Testing AlwaysOn Changes

**NEVER run `npx cross-env NODE_ENV=dev_on_demand tsx <file>` directly on AlwaysOn infra files.**

AlwaysOn components (`@labs/alwayson`) are a **shared library** consumed by:
- `NitroUMDP` - Main pipeline workspace
- `NitroUMDPProductUsage` - Product usage pipelines

### Correct Workflow

1. **Make changes** in `sources/dev/AlwaysOn/infra/src/`
2. **Build and package** the library
3. **Test in consumer workspace** (NitroUMDP or NitroUMDPProductUsage)

---

## Project Structure

```
sources/dev/AlwaysOn/
├── infra/                    # @labs/alwayson package
│   ├── src/
│   │   ├── PipelineBuilders/ # Pipeline builder implementations
│   │   ├── Resources/        # SND configs, dimension mappings
│   │   ├── TypeScriptGenerator/ # Metaconfig code generator
│   │   └── common/           # Shared utilities
│   ├── tests/                # Unit tests (Jest)
│   └── package.json
├── scenarios/                # @labs/alwaysonscenario package
├── products/                 # @labs/alwaysonproduct package
└── HowToDevelopThisPackage.md
```

---

## Development Workflow

### Step 1: Make Changes in AlwaysOn

Edit files in the infra package:
```
sources/dev/AlwaysOn/infra/src/
```

Common locations:
| Component | Path |
|-----------|------|
| Pipeline Builders | `src/PipelineBuilders/` |
| SND Config | `src/Resources/SND/DefaultSNDConfigResources.ts` |
| Standard Dimensions | Consumer workspace (NitroUMDP) |
| TypeScript Generator | `src/TypeScriptGenerator/` |
| Common Utilities | `src/common/` |

### Step 2: Run Unit Tests (Optional but Recommended)

```powershell
cd sources/dev/AlwaysOn/infra
yarn test
```

For specific tests:
```powershell
yarn test tests/PipelineBuilders/YourBuilder.test.ts
```

### Step 3: Refresh Local Package in Consumer Workspace

Use the automated refresh script (see `references/local_refresh_alwayson.ps1` for full implementation):

```powershell
# From repo root:
.\.github\skills\alwayson-dev\references\local_refresh_alwayson.ps1 -TargetDir "sources\dev\NitroUMDP"

# Or for NitroUMDPProductUsage:
.\.github\skills\alwayson-dev\references\local_refresh_alwayson.ps1 -TargetDir "sources\dev\NitroUMDPProductUsage"
```

**What the script does:**
1. Bumps `@labs/alwayson` version (UTC timestamp-based: `x.y.yyyyMMddHHmm-beta.N`)
2. Runs `yarn package` in AlwaysOn/infra
3. Updates NitroUMDP's `package.json` to reference the local `.tgz` file
4. Runs `yarn install` in NitroUMDP

> ⚠️ **Always bump version** - The script has a `-SkipBump` option but **do not use it**. Skipping version bump causes yarn/npm cache issues where the old package content is used despite code changes.

> 🔴 **MANDATORY: Always run `local_refresh_alwayson.ps1` BEFORE testing in the target workspace.** Do NOT skip this step and jump directly to `yarn package` or scaffolding — the consumer workspace will still reference the old `@labs/alwayson` package without this refresh.

### Step 4: Test in Consumer Workspace

> ⚠️ **Step 3 (local refresh) is a prerequisite.** If you haven't run the refresh script, your changes will NOT be reflected in the consumer workspace.

After refreshing the local package, test your changes:

```powershell
cd sources/dev/NitroUMDP

# Run scaffolding (generates SCOPE scripts from TypeScript)
yarn package

# Or test specific entity in watch mode
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/YourEntity.ts
```

> ⚠️ **BUILD TIME WARNING**: `yarn package` **in NitroUMDP** takes **~5 minutes** to complete (AlwaysOn/infra only takes ~15s). When running NitroUMDP build:
> - Use `isBackground: true` in `run_in_terminal` tool to avoid blocking
> - Do NOT interrupt the build process
> - Continue with other tasks while waiting for build to complete
> - Check build status with `get_terminal_output` tool when needed

### Step 5: Clean Up Before Committing

1. **Revert package.json changes** (local file references):
   ```powershell
   git checkout -- sources/dev/NitroUMDP/package.json
   ```

2. **Remove generated .tgz files**:
   ```powershell
   rm sources/dev/AlwaysOn/infra/labs-alwayson-*.tgz
   ```

3. **Commit your actual changes**
Usually you don't need to commit change in Nitro workspace like NitroUMDP. We will have separate PR to include the package version bump and modifications to workspace.

---

## Common Development Tasks

### Adding a New Pipeline Builder

1. Create builder in `infra/src/PipelineBuilders/YourBuilder/`
2. Export from `infra/src/PipelineBuilders/index.ts`
3. Add tests in `infra/tests/PipelineBuilders/`
4. Run `.\.github\skills\alwayson-dev\references\local_refresh_alwayson.ps1 -TargetDir "sources\dev\NitroUMDP"` to pick up changes
5. Test in NitroUMDP with `yarn package` or `npx cross-env NODE_ENV=dev_on_demand tsx`

### Modifying DefaultSNDConfigResources

The SND (Standard Numeric Dimension) config is at:
```
sources/dev/AlwaysOn/infra/src/Resources/SND/DefaultSNDConfigResources.ts
```

After modification:
1. Run `local_refresh_alwayson.ps1 -TargetDir sources\dev\NitroUMDP` (**must do this first**)
2. Then test affected pipelines with `yarn package` in NitroUMDP

### Adding a Standard Dimension

Standard dimensions are created in the **consumer workspace** (NitroUMDP), not in AlwaysOn infra:

```
sources/dev/NitroUMDP/src/AlwaysOn/configs/StandardDimension/
```

See the `udm-dimension-creation` skill for the full workflow.

### Modifying TypeScript Generator

The generator converts Nitro V1 metaconfig to TypeScript:
```
infra/src/TypeScriptGenerator/
```

After changes:
1. Run unit tests: `yarn test tests/TypeScriptGenerator/`
2. Refresh in NitroUMDP
3. Test with a sample metaconfig

---

## Manual Refresh Steps

If `local_refresh_alwayson.ps1` fails, follow these manual steps:

```powershell
# 1. Build and pack in AlwaysOn
cd sources/dev/AlwaysOn/infra
yarn package

# 2. Find the generated .tgz file
$tgz = Get-ChildItem labs-alwayson-*.tgz | Sort-Object LastWriteTime -Descending | Select-Object -First 1

# 3. Update NitroUMDP to use local package
cd ../../NitroUMDP
# Edit package.json: "@labs/alwayson": "file:../AlwaysOn/infra/<tgz-filename>"

# 4. Install
yarn install
```

---

## Troubleshooting

### NPM Registry Authentication Errors

If you see `E401 Unable to authenticate` or `Couldn't find package "X" on the "npm" registry`:

```powershell
cd sources/dev/AlwaysOn/alwayson-mcp  # or the package directory
artifacts-npm-credprovider
yarn install
```

### Build Errors in AlwaysOn

```powershell
cd sources/dev/AlwaysOn/infra
yarn clean    # Clear build artifacts
yarn package  # Rebuild
```

### Package Not Updated After Refresh

1. Clear yarn cache:
   ```powershell
   yarn cache clean @labs/alwayson
   ```

2. Remove and reinstall:
   ```powershell
   rm -r node_modules/@labs/alwayson
   yarn install
   ```

### TypeScript Errors After Refresh

If you see import errors after refresh:
1. Restart VS Code TypeScript server: `Ctrl+Shift+P` → "TypeScript: Restart TS Server"
2. Or reload window: `Ctrl+Shift+P` → "Developer: Reload Window"

### Test Failures

```powershell
# Run tests with verbose output
yarn test --verbose

# Run specific test
yarn test --testPathPattern="YourTest"

# Debug test
yarn test --runInBand --detectOpenHandles
```

---

## Best Practices

1. **Always run unit tests** before refreshing to consumer workspace
2. **Use watch mode** during development:
   ```powershell
   yarn test --watch
   ```
3. **Don't commit local package references** - always revert package.json
4. **Document breaking changes** in commit messages
5. **Version bumps**:
   - Patch: Auto-generated by CI/CD
   - Minor: New features
   - Major: Breaking changes

---

## Release Pipelines

### Publishing Packages

To release AlwaysOn components, trigger the appropriate pipeline:

| Component | Pipeline | Definition ID | URL |
|-----------|----------|---------------|-----|
| `@labs/alwayson-cli` | AlwaysOn CLI Release | 51842 | [Pipeline](https://o365exchange.visualstudio.com/O365%20Core/_build?definitionId=51842) |
| `@labs/alwayson-mcp` | AlwaysOn MCP Release | 51532 | [Pipeline](https://o365exchange.visualstudio.com/O365%20Core/_build?definitionId=51532) |
| `@labs/alwayson-telemetry` | AlwaysOn Telemetry Release | 52455 | [Pipeline](https://o365exchange.visualstudio.com/O365%20Core/_build?definitionId=52455) |
| `@labs/alwayson` | AlwaysOn Infra Release | 48884 | [Pipeline](https://o365exchange.visualstudio.com/O365%20Core/_build?definitionId=48884) |
| AlwaysOn Portal | Portal Static Web App Deploy | 52181 | [Pipeline](https://o365exchange.visualstudio.com/O365%20Core/_build?definitionId=52181) |

### AlwaysOn Portal Pipeline

The Portal pipeline deploys to Azure Static Web Apps automatically on master merge.

**Pipeline Details:**
- **Definition ID:** 52181
- **YAML:** `.pipelines/AlwaysOn/Release-AlwaysOn-Portal-Package.yml`
- **Trigger:** Changes to `sources/dev/AlwaysOn/alwayson-portal/**`
- **Target:** Azure Static Web Apps (Production environment)

**Key Configuration:**
- Uses `npmAuthenticate@0` task for Azure Artifacts authentication
- Requires `.npmrc` file in portal directory for Enzyme feed access
- Uses `geeklearningio.gl-vsts-tasks-yarn.yarn-task.Yarn@3` for yarn operations
- Secrets stored in `alwayson-portal-secrets` variable group

**Troubleshooting Portal Build Failures:**

| Error | Cause | Fix |
|-------|-------|-----|
| `401 Unauthorized` on yarn install | Missing npm authentication | Ensure `npmAuthenticate@0` task runs before yarn install |
| `@microsoft/*` package fetch fails | Missing `.npmrc` | Add `.npmrc` with Enzyme registry config |
| Static Web App deploy fails | Invalid `deployment_token` | Check `alwayson-portal-secrets` variable group |

---

## NPM Registry Authentication

When working with AlwaysOn packages, you need to authenticate with the internal Enzyme npm registry before installing dependencies.

### Authentication Pattern

```powershell
# 1. Navigate to the package directory
cd sources/dev/AlwaysOn/alwayson-mcp  # or alwayson-cli, infra, etc.

# 2. Run the credential provider to authenticate
artifacts-npm-credprovider

# Expected output:
# 🔑 Validating credentials...
# 🔑 Authenticating to package registries...
# ✅ Automatic authentication successful.

# 3. Now you can install packages
yarn add @playwright/test@latest
yarn install
```

### When to Authenticate

Run `artifacts-npm-credprovider` when you see:
- `E401 Unable to authenticate` errors
- `Couldn't find package "X" on the "npm" registry` errors
- After opening a new terminal session

### Available Packages on Enzyme Registry

Some packages are available on the internal Enzyme registry:

| Package | Registry | Notes |
|---------|----------|-------|
| `@playwright/test` | Enzyme | Browser automation for testing |
| `@labs/*` | Enzyme | All AlwaysOn packages |
| `@microsoft/*` | Enzyme | Microsoft internal packages |

> ⚠️ **Note:** Some packages may not be available on the internal registry. Check [Enzyme Feed](https://o365exchange.visualstudio.com/O365%20Core/_artifacts/feed/Enzyme) for available packages.

---

## Testing MCP and CLI Tools Locally

When developing `@labs/alwayson-mcp` or `@labs/alwayson-cli`, it's strongly recommended to **bump the version** before reinstalling locally. This makes it easy to confirm you're running the newly built package and avoids confusion where the global install continues to point at an older build.

### ⚠️ CRITICAL: Always Bump Version

**Every local test iteration MUST bump a minor version suffix.** Use `-beta.N` or similar:

```
0.1.0-alpha.26           # Base version
0.1.0-alpha.26-beta.1    # First local test
0.1.0-alpha.26-beta.2    # Second local test
0.1.0-alpha.26-beta.3    # Third local test
```

**Why?** Reinstalling the same `name@version` repeatedly can be confusing when verifying what’s actually on disk. Bumping the version gives you a reliable “you’re running the right build” signal.

> 📌 **alwayson-mcp version.ts**: The MCP package uses build-time version injection. When you bump the version in `package.json`, run `yarn build` (or `npm run generate-version`) to regenerate `src/generated/version.ts`. This file is committed to the repo so that IDE/tsc works without a build step. The `yarn build` command automatically regenerates it, so just remember: **bump version → build → commit both `package.json` and `src/generated/version.ts`**.

### Local Testing Workflow for alwayson-mcp

```powershell
# 1. Make your changes in sources/dev/AlwaysOn/alwayson-mcp/src/

# 2. Bump version in package.json (add -beta.N suffix)
# Example: "0.1.0-alpha.26" → "0.1.0-alpha.26-beta.1"

# 3. Authenticate and install dependencies (if needed)
cd sources/dev/AlwaysOn/alwayson-mcp
artifacts-npm-credprovider  # Run this if you see auth errors
yarn install                # Install dependencies

# 4. Build, pack, and install globally
yarn build
yarn pack --filename alwayson-mcp-local.tgz
npm install -g alwayson-mcp-local.tgz

> Tip: avoid `--force` in the standard workflow; only use it as a last-resort troubleshooting step if npm refuses to reinstall.

# 4. Test your changes
alwayson-mcp --version  # Should show new version
alwayson-mcp lineage-server 3456  # Or whatever command you're testing
```

### Local Testing Workflow for alwayson-cli

```powershell
# 1. Make your changes in sources/dev/AlwaysOn/cli/src/

# 2. Bump version in package.json (add -beta.N suffix)

# 3. Build, pack, and install globally
cd sources/dev/AlwaysOn/cli
yarn build
yarn pack --filename alwayson-cli-local.tgz
npm install -g alwayson-cli-local.tgz

> Tip: avoid `--force` in the standard workflow; only use it as a last-resort troubleshooting step if npm refuses to reinstall.

# 4. Test your changes
alwayson-cli --version
```

### Quick Commands for Testing

After bumping version in package.json:

```powershell
# For alwayson-mcp
cd sources/dev/AlwaysOn/alwayson-mcp
artifacts-npm-credprovider  # Authenticate first (if needed)
yarn install && yarn build
yarn pack --filename alwayson-mcp-local.tgz
npm install -g alwayson-mcp-local.tgz

# For alwayson-cli
cd sources/dev/AlwaysOn/cli
artifacts-npm-credprovider  # Authenticate first (if needed)
yarn install && yarn build
yarn pack --filename alwayson-cli-local.tgz
npm install -g alwayson-cli-local.tgz
```

### Before Committing

1. **Decide on final version**: Remove `-beta.N` suffix or bump to next proper version
2. **Rebuild to regenerate version.ts** (for alwayson-mcp): `cd sources/dev/AlwaysOn/alwayson-mcp && yarn build` — this updates `src/generated/version.ts` from `package.json`
3. **Clean up local .tgz files**: `Remove-Item -Path alwayson-mcp-local.tgz, alwayson-cli-local.tgz -ErrorAction SilentlyContinue`
4. **Commit with proper version** — include both `package.json` and `src/generated/version.ts` for alwayson-mcp

---

### Triggering a Release

```powershell
# Release @labs/alwayson-cli
az pipelines run --id 51842 --branch "your-branch" --organization "https://dev.azure.com/o365exchange" --project "O365 Core"

# Release @labs/alwayson-mcp
az pipelines run --id 51532 --branch "your-branch" --organization "https://dev.azure.com/o365exchange" --project "O365 Core"

# Release @labs/alwayson-telemetry
az pipelines run --id 52455 --branch "your-branch" --organization "https://dev.azure.com/o365exchange" --project "O365 Core"

# Release @labs/alwayson
az pipelines run --id 48884 --branch "your-branch" --organization "https://dev.azure.com/o365exchange" --project "O365 Core"
```

### Pre-Release Checklist

1. ✅ All tests pass (`yarn test`)
2. ✅ Version bumped in `package.json`
3. ✅ `src/generated/version.ts` regenerated (`yarn build`) and committed (for alwayson-mcp)
4. ✅ Build succeeds (`yarn package`)
5. ✅ Changes committed and pushed
6. ✅ PR merged (for official releases) or use feature branch (for testing)

---

## Quick Reference

| Task | Command | Location | Time |
|------|---------|----------|------|
| Run unit tests | `yarn test` | AlwaysOn/infra | ~30s |
| Build AlwaysOn package | `yarn package` | AlwaysOn/infra | ~15s |
| Refresh in consumer workspace | `.\.github\skills\alwayson-dev\references\local_refresh_alwayson.ps1 -TargetDir <path>` | repo root | ~2min |
| Build NitroUMDP | `yarn package` | NitroUMDP | **~5min** (use background) |
| Test specific entity | `npx cross-env NODE_ENV=dev_on_demand tsx src/...` | NitroUMDP | ~30s |
| Clean build | `yarn clean && yarn package` | AlwaysOn/infra | ~20s |

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- "AlwaysOn", "@labs/alwayson", "infra package"
- "pipeline builder", "ScopeConnector"
- "local_refresh_alwayson", "refresh local package"
- "test in NitroUMDP", "consumer workspace"

### Test Scenarios

| Scenario | User Prompt | Expected Behavior |
|----------|-------------|-------------------|
| Make changes | "modify pipeline builder" | Edit in AlwaysOn/infra/src/ |
| Test changes | "test my AlwaysOn changes" | Run local_refresh_alwayson.ps1 -TargetDir, then test in consumer workspace |
| Unit test | "run AlwaysOn tests" | Run `yarn test` in AlwaysOn/infra |

### Health Check

```powershell
# Verify AlwaysOn package structure
Test-Path "sources/dev/AlwaysOn/infra/package.json"
Test-Path ".github/skills/alwayson-dev/references/local_refresh_alwayson.ps1"
```

### Known Limitations

- **Never run tsx directly on AlwaysOn**: Must test in consumer workspace
- **Always bump version**: Skipping causes cache issues
- **Two consumers**: Changes affect both NitroUMDP and NitroUMDPProductUsage

---

## Telemetry Queries

Query AlwaysOn MCP/CLI usage from Application Insights.

**App ID:** `e45f881d-2dbb-4318-8ea4-c1ea99780306`

### Event Summary

```powershell
# Last 7 days
az monitor app-insights query --apps e45f881d-2dbb-4318-8ea4-c1ea99780306 --offset 7d --analytics-query "customEvents | summarize count() by name | order by count_ desc" -o json

# Last 30 days
az monitor app-insights query --apps e45f881d-2dbb-4318-8ea4-c1ea99780306 --offset 30d --analytics-query "customEvents | summarize count() by name | order by count_ desc" -o json
```

### Tool Usage

```powershell
# Tool call counts (30 days)
az monitor app-insights query --apps e45f881d-2dbb-4318-8ea4-c1ea99780306 --offset 30d --analytics-query "customEvents | where name == 'MCPToolCall' | extend toolName = tostring(customDimensions.toolName) | summarize calls = count() by toolName | order by calls desc" -o json
```

### User Activity

```powershell
# Events by user (30 days)
az monitor app-insights query --apps e45f881d-2dbb-4318-8ea4-c1ea99780306 --offset 30d --analytics-query "customEvents | extend userAlias = tostring(customDimensions.userAlias) | where userAlias != '' | summarize events = count() by userAlias | order by events desc" -o json
```

### Raw Events

```powershell
# Recent events with details (last 1 hour by default, use --offset to change)
az monitor app-insights query --apps e45f881d-2dbb-4318-8ea4-c1ea99780306 --offset 1d --analytics-query "customEvents | project timestamp, name, customDimensions | order by timestamp desc | take 50" -o json
```

### Common Time Ranges

| Range | `--offset` value |
|-------|------------------|
| 1 hour | `1h` (default) |
| 1 day | `1d` |
| 7 days | `7d` |
| 30 days | `30d` |
| 90 days | `90d` |
