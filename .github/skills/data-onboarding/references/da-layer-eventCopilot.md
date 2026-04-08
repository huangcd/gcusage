# DA CopilotUTel/CopilotAria Onboarding Reference

## Entry Rule

Use this reference only for **CopilotUTel/CopilotAria** onboarding.

- Supported sources: **OTel (UTel)** and **Aria**
- Unsupported Copilot DA sources: continue with standard DA flow in [da-layer-other.md](da-layer-other.md)
- Implementation model: **config-driven** (`WorkloadConfig` updates only)

**Questioning rule:**
- When user asks "what info is needed", do **not** ask for a separate `Scope` field.
- Ask only for **source type** (`OTel (UTel)` or `Aria`) and continue based on that answer.

---

## Key Files

| File | Path | Purpose |
|------|------|---------|
| Otel Metaconfigs | `src/AlwaysOn/configs/EventCopilot/Metaconfigs/otelCopilotMetaconfigs.ts` | OTel workload definitions |
| Aria Metaconfigs | `src/AlwaysOn/configs/EventCopilot/Metaconfigs/ariaCopilotMetaconfigs.ts` | Aria workload definitions |
| Common Types | `src/AlwaysOn/configs/EventCopilot/PipelineBuilders/common.ts` | `WorkloadConfig`, `TelemetrySource` interfaces |
| Builder | `src/AlwaysOn/configs/EventCopilot/builder.ts` | Validates + registers workloads |
| Test Plan | `src/AlwaysOn/configs/EventCopilot/testplan.ts` | E2E test configuration |

### Templates

| Template | Purpose |
|----------|---------|
| [da-eventCopilot-template.md](../templates/da-eventCopilot-template.md) | Unified OTel + Aria templates, filters, and insertion rules |

---

## Workflow

### 1) Ask source type (no Scope question)

- Ask: "What is the source type: **OTel (UTel)** or **Aria**?"
- If source is **OTel (UTel)** or **Aria**: continue with this reference
- Otherwise: return to standard DA process in [da-layer-other.md](da-layer-other.md)

### 2) Collect workload details

Collect:
1. `workloadName` (PascalCase, unique across Otel + Aria)
2. `telemetrySources` (one or more)
   - `name` (required)
   - `description` (optional)
   - `ariaTenantIdList` (optional)
   - `eventNameList` (optional)
   - `customWhereCondition` (optional)
3. Optional `datasetLayout`
4. Optional `retention` (default 540)

### 3) Validate inputs

- Unique workload name across both metaconfigs files
- At least one telemetry source
- Warn for invalid tenant ID format (should be 32-char hex)
- Warn when a source has no filters

### 4) Generate and insert WorkloadConfig

- OTel source → `otelCopilotMetaconfigs.ts` (`otelWorkloadsConfig`)
- Aria source → `ariaCopilotMetaconfigs.ts` (`ariaWorkloadsConfig`)

Insertion rules:
- Append before closing `];`
- Add a blank line before new block
- Preserve existing entries
- Ensure `ideasPath` import exists when using `datasetLayout`

### Mandatory execution sequence (must follow in order)

After collecting/validating inputs, execute this exact sequence:

1. **Update metaconfig** (`otelCopilotMetaconfigs.ts` or `ariaCopilotMetaconfigs.ts`)
2. **Ask user to review** metaconfig update and confirm

Do not skip or reorder these steps.

### 5) Optional testing

If user wants testing, follow nitro-test workflow:

- If user modified `otelCopilotMetaconfigs.ts`, set `TEST_CONFIG.otel.enabled = true` in `src/AlwaysOn/configs/EventCopilot/testplan.ts`, and ensure `TEST_CONFIG.otel.components.connector/pipeline/view` are all `true`.
- If user modified `ariaCopilotMetaconfigs.ts`, set `TEST_CONFIG.aria.enabled = true` in `src/AlwaysOn/configs/EventCopilot/testplan.ts`, and ensure `TEST_CONFIG.aria.components.connector/pipeline/view` are all `true`.

```powershell
cd sources/dev/NitroUMDP
yarn compile
npx cross-env NODE_ENV=dev_on_demand tsx src/AlwaysOn/configs/EventCopilot/testplan.ts
```

### 6) Next step: Create AV layer pipeline

After DA onboarding for CopilotUTel/CopilotAria is confirmed (and optional testing is complete), the next step is to create the AV layer pipeline.

**Mandatory proactive follow-up:**
- Ask whether the user wants to continue with **full stack onboarding** now: `DA + AV + CAAU + Outcome`.
- If yes, proceed to AV immediately and continue downstream.
- If no, stop at DA.

- Continue with [av-layer.md](av-layer.md)
- Use the newly onboarded EventCopilot DA output as AV input
- Follow the standard AV workflow for filtering, enrichment, and output schema

Downstream model note:

- DA has two variants (EventCopilot OTel/Aria vs Other DA)
- For downstream layers, framework and workflow are the same
- The key difference is **AV input source wiring**

**No middle layer between DA and AV (required pattern):**

- For OTel source onboarding, AV should read from `otelCopilotView` directly (same pattern as `pageartifactCopilotTransform.ts`)
- For Aria source onboarding, AV should read from `ariaCopilotView` directly
- In both cases, pass `Workload` using the **exact `workloadName` you added in metaconfig** (`otelCopilotMetaconfigs.ts` or `ariaCopilotMetaconfigs.ts`)

Example pattern:

```typescript
import { otelCopilotView, ariaCopilotView } from "@alwaysOn/configs/EventCopilot/builder";

// OTel AV input (Workload must match metaconfig workloadName exactly)
const otelInput = query.read(otelCopilotView).withArgs({ Workload: "<ExactOtelMetaconfigWorkloadName>" }).toDynamic();

// Aria AV input (Workload must match metaconfig workloadName exactly)
const ariaInput = query.read(ariaCopilotView).withArgs({ Workload: "<ExactAriaMetaconfigWorkloadName>" }).toDynamic();
```

Use the view that matches the onboarding source type; do not introduce an extra intermediate layer unless explicitly required.

For CAAU/Outcome after AV, continue with the standard shared workflow.

---

## Filter Logic

| Scope | Logic |
|-------|-------|
| Within one source | `ariaTenantIdList` AND `eventNameList` AND `customWhereCondition` |
| Across sources | UNION ALL (OR) |
| No filters | matches all events (confirm intentionally) |

---

## Common Mistakes

- Duplicate workload names across OTel and Aria
- Updating wrong metaconfigs file
- Editing builder logic (not needed)
- Missing `ideasPath` import when using custom `datasetLayout`
