# Copilot Workload Config Template

Use this template for both OTel and Aria workload onboarding in EventCopilot.

**File locations:**
- OTel: `src/AlwaysOn/configs/EventCopilot/Metaconfigs/otelCopilotMetaconfigs.ts` (`otelWorkloadsConfig`)
- Aria: `src/AlwaysOn/configs/EventCopilot/Metaconfigs/ariaCopilotMetaconfigs.ts` (`ariaWorkloadsConfig`)

---

## WorkloadConfig Template

```typescript
// {WorkloadName} - {Brief description}
// {What telemetry this workload captures}
{
    workloadName: "{WorkloadName}",
    telemetrySources: [
        {
            name: "{SourceName}",
            // description: "{Optional context}",
            // ariaTenantIdList: ["{32-char-hex-tenant-id}"],
            // eventNameList: ["{Namespace.Event.Name}"],
            // customWhereCondition: '{raw SQL WHERE clause}',
        },
    ],
    // retention: 540,
    // parquetCompressionEnabled: true,
    // datasetLayout: ideasPath.publish({
    //     audience: "Neutral",
    //     category: "Usage",
    //     entity: "User",
    //     path: "Actions",
    //     assetName: "{AssetName}",
    // }),
},
```

---

## OTel Example

```typescript
{
    workloadName: "PageArtifactCopilot",
    telemetrySources: [
        {
            name: "Office Fluid",
            ariaTenantIdList: ["6a8929bcfc6d44e9b13fee392ada9cf0"],
            eventNameList: [
                "Office.Fluid.Copilot.UserAction.CopilotAsk",
                "Office.Fluid.SharedHeader.UserAction.HandoffOpenClicked",
            ],
        },
        {
            name: "Office AI Hub Shared",
            ariaTenantIdList: ["3e303231999547c4b2a9e6c535b94961"],
            eventNameList: [
                "Office.AIHubShared.AiView.Event.CopilotFeatureSeen",
                "Office.AIHubShared.AiView.Event.CopilotFeatureTried",
            ],
        },
    ],
},
```

## Aria Example

```typescript
{
    workloadName: "OutlookCopilot",
    telemetrySources: [
        {
            name: "OWA",
            description: "Outlook Web and Office PeopleHub",
            ariaTenantIdList: ["56468f6991c348029c6bba403b444607"],
        },
        {
            name: "iOS",
            description: "Outlook iOS",
            ariaTenantIdList: ["a3d002bcf51b49f6bb8ddd8f9211c58a"],
        },
    ],
},
```

---

## Filter Logic

```
Within ONE TelemetrySource:
  ariaTenantIdList        -> AriaTenantId IN (...)
       AND
  eventNameList           -> EventInfo_Name IN (...)
       AND
  customWhereCondition    -> (raw SQL)

Across MULTIPLE TelemetrySources:
  Source1 UNION ALL Source2 UNION ALL Source3
```

---

## OTel vs Aria Output

| Aspect | OTel | Aria |
|--------|------|------|
| Dataset name | `{WorkloadName}OtelEventHourlyFast_Dst` | `{WorkloadName}AriaEventHourlyFast_Dst` |
| Partitioning | Hash (2500 buckets) | Range (1000 buckets) |
| Clustering | `[AriaTenantId, SessionId]` | `[AriaTenantId, DeviceInfo_Id, PageViewId]` |

---

## Insertion Checklist

- [ ] Append entry before closing `];`
- [ ] Add a blank line before the new entry
- [ ] Keep existing entries unchanged
- [ ] Confirm workload name is unique across OTel + Aria files
- [ ] Omit optional fields when default behavior is intended
- [ ] Add `ideasPath` import only if `datasetLayout` is used
