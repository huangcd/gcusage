# Test File Templates - Detailed Reference

This document contains test file templates and examples for the nitro-test skill.

## File Location

All test files should be placed at: `src/AlwaysOn/configs/{PipelineName}/dev.ts`

---

## Approach Selection

| Approach | When to Use | Pattern |
|----------|-------------|---------|
| **Builder-based** | Pipeline has `PipelineBuilder` classes with `getEntities()` | `...Builder.getEntities()` |
| **Direct entities** | No builders, direct entity exports | Import entity directly |
| **Hybrid** | Mix of builders and direct entities | Combine both patterns |

---

## Builder-Based Approach

Use when the pipeline has `PipelineBuilder` classes with `getEntities()` method.

```typescript
import * as path from "path";
import { dateTime } from "@nitro/nitro";
import { AVBuilder } from "./AV/{Pipeline}_AV";
import { CAAUBuilder } from "./CAAU/{Pipeline}_Com_CAAU";

const allEntities = [
    ...AVBuilder.getEntities(),
    ...CAAUBuilder.getEntities(),
];

if (path.resolve(process.argv[1]) === __filename) {
    const testStartDateTime = dateTime.utc(YYYY, MM, DD);
    const testEndDateTime = dateTime.utc(YYYY, MM, DD + 1);
    
    CAAUBuilder.test(testStartDateTime, testEndDateTime, allEntities, "{TestName}");
}
```

---

## Direct Entity Approach

Use when there are no builders, only direct entity exports.

```typescript
import * as path from "path";
import { dateTime } from "@nitro/nitro";
import workspace from "@workspace";
import { myEntity } from "./MyEntity";

if (path.resolve(process.argv[1]) === __filename) {
    workspace.dev((t) => {
        const startTime = dateTime.utc(YYYY, MM, DD);
        const endTime = dateTime.utc(YYYY, MM, DD + 1);

        t.test("{TestName}", [
            { entity: myEntity, startTime, endTime, partitions: ["ROW", "EUDB"] }
        ]);
    });
}
```

---

## Full Examples

### Example 1: Builder-Based (AV + CAAU)

```typescript
import * as path from "path";
import { dateTime } from "@nitro/nitro";
import { AVBuilder } from "./AV/BizChat_AV";
import { CAAUBuilder } from "./CAAU/BizChat_Com_CAAU";

const allEntities = [
    ...AVBuilder.getEntities(),
    ...CAAUBuilder.getEntities(),
];

if (path.resolve(process.argv[1]) === __filename) {
    CAAUBuilder.test(
        dateTime.utc(2026, 1, 1, 0),
        dateTime.utc(2026, 1, 1, 1),  // 1 hour for hourly pipeline
        allEntities,
        "BizChat_E2E_Test"
    );
}
```

### Example 2: Direct Entity (Standard Dimension)

```typescript
import * as path from "path";
import { dateTime } from "@nitro/nitro";
import workspace from "@workspace";
import { ideasInputMethod, dimMapInputMethod } from "./IDEASInputMethod";

if (path.resolve(process.argv[1]) === __filename) {
    workspace.dev((env) => {
        const start = dateTime.utc(2026, 1, 1);
        const end = start.plus({ days: 1 });

        env.test("IDEASInputMethodTest", [
            { entity: ideasInputMethod, startTime: start, endTime: end, partitions: ["ROW"] },
            { entity: dimMapInputMethod, startTime: start, endTime: end, partitions: ["ROW"] },
        ]);
    });
}
```

### Example 3: Hybrid (Builders + Direct Entity)

```typescript
import workspace from "@workspace";
import { dateTime } from "@nitro/nitro";
import ActionView from "./AV/SharePointCopilot_AV";
import commercial from "./CAAU/Commercial/SharePointCopilot_Com_CAAU";
import { ODSPHourly_ExtView } from "../../OneDrive/EV/ODSPHourly_Ext";

workspace.dev((t) => {
    const start = dateTime.utc(2026, 1, 1);
    const end = dateTime.utc(2026, 1, 2);

    const testEntities = [
        ...commercial.getEntities().map(e => ({ 
            entity: e.entity, startTime: start, endTime: end, partitions: e.partitions 
        })),
        ...ActionView.getEntities().map(e => ({ 
            entity: e.entity, startTime: start, endTime: end, partitions: e.partitions || ["ROW", "EUDB"] 
        })),
        { entity: ODSPHourly_ExtView, startTime: start, endTime: end, partitions: ["ROW", "EUDB"] },
    ];

    t.test("SharePointCopilot_E2E", testEntities);
});
```

---

### Example 4: DataValidation with ClickHouse Export

📖 See [data-validation-clickhouse.md](data-validation-clickhouse.md) for the full template, config reference, querying guide, and troubleshooting.

---

## Validate Output

After CAAU pipeline completes, verify data in Kusto:

```kusto
// Check CA view
{Dataset}_CA_V1(datetime(2026-01-01), datetime(2026-01-02))
| take 100

// Check AU view  
{Dataset}_AU_V1(datetime(2026-01-01), datetime(2026-01-02))
| summarize Users = dcount(UserId)
```

---

## Test Window Guidelines

### Date Validation Rules

- Read current test file to check hardcoded date
- **If date is within 7 days of today:** ✅ Auto-approve, no user confirmation needed
- **If date is older than 7 days:** ⏸️ Ask user for confirmation
  - Suggest recent date: **today - 5 days** (e.g., 2026-01-03 if today is 2026-01-08)
  - Prompt: "Test date [old date] is more than 7 days old. Use [suggested date] instead?"

### Minimize COGS

Use the smallest effective window:

| Pipeline Type | Test Window | Example |
|---------------|-------------|---------|
| Hourly pipeline | **1 hour** | `dateTime.utc(2026, 1, 1, 0)` to `dateTime.utc(2026, 1, 1, 1)` |
| Daily pipeline | **1 day** | `dateTime.utc(2026, 1, 1)` to `dateTime.utc(2026, 1, 2)` |

---

## Comment Block Template

When generating or updating `dev.ts`, include a comment block at the top noting changed files:

```typescript
/**
 * E2E Test: BizChatCopilotFast CAAU
 * 
 * PR Changed Files:
 * - M  IDEASInputMethod.ts (upstream dimension)
 * - M  IDEASDeploymentRing.ts (upstream dimension)
 * - M  BizChatCopilotFast_Com_CAAU_MetaConfig.json
 * 
 * NOT included (not changed in PR):
 * - BizChat_AV, BizChat_AV_Daily, BizChatHourly DataAcquisition
 * - BizChatCopilotFinal_Com_CAAU, BizChatCopilotFinal_Con_CAAU
 */
```
