# Deploy Test - Detailed Reference

This document contains detailed deployment steps for E2E tests.

## Recommended Command

**ALWAYS use this command pattern for running E2E tests:**

```bash
cd sources/dev/NitroUMDP
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{PipelineName}/dev.ts
```

### Examples

```bash
# For pipeline-specific test
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/Outcome/CopilotChat/dev_ProductCategoryTest.ts

# For standard dimension test
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/StandardDimension/IDEASProductCategory.ts
```

### Why This Command?

| Component | Purpose |
|-----------|---------|
| `npx cross-env` | Cross-platform environment variable setting |
| `NODE_ENV=dev_on_demand` | Triggers on-demand test deployment mode |
| `tsx` | Direct TypeScript execution (no pre-compilation needed) |

**Don't use:** `yarn devx`, `node lib/...`, `tsc && node` - May cause inconsistent behavior or bypass required environment setup

---

## Development Workflow (Optional)

For faster iterations, you can use watch mode:

```bash
# Terminal 1: Start watch mode (auto-compile on save)
# Use background mode to avoid blocking the agent
yarn build --watch
```

> **Note**: When using `run_in_terminal` tool, set `isBackground: true` for the watch command so the agent can continue with other tasks while the build process monitors file changes.

```bash
# Terminal 2: After saving changes, run test
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/{PipelineName}/dev.ts
```

---

## Polling for Deployment Completion

**Run in background mode** and poll for completion:

```typescript
// 1. Start in background
run_in_terminal({ command: "...", isBackground: true })

// 2. Poll every 10 seconds until success
while (true) {
    const output = get_terminal_output(terminalId);
    if (output.includes("Deployment status: Succeeded")) {
        // Extract deployment ID and wizard links
        break;
    } else if (output.includes("Deployment status: Failed")) {
        // Handle failure
        break;
    }
    sleep(10 seconds);
}
```

---

## Record Deployment Info

Extract from successful deployment output:

```
info Deployment was successful! Navigate to your test:
    {
        ID: dd19e9bb-74cc-4d76-9a2b-622fad026480
        Timestamp: 2025-12-22T10:10:49.443+08:00
        Wizard Links:
        ROW => https://nitrowizardprod.azurewebsites.net/debug/{user}{TestName}-ROW
    }
```

**Record for PR:**
- Deployment ID (the `ID` field above, aka "Nitro V2 Test Deployment IDs" in PR template)
- Wizard link(s)
- Timestamp
