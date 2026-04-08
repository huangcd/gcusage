# Profile Patterns

Patterns for reading profiles, applying extensions, and joining profile data for enrichment.

---

## query.read() with timeRange - Lookback Patterns

Read dimension tables with lookback period using `latestFromInDays`:

```typescript
const lookingbackDays = 3;

const productDim = query
    .read(PLSCoreDimensionsContracts.IDEASProduct_v1, {
        timeRange: (t) => t.latestFromInDays(query.variables.windowStartTime, lookingbackDays),
    })
    .toDynamic()
    .named("ProductDim");

const clientOSDim = query
    .read(PLSCoreDimensionsContracts.IDEASClientOS_v2, {
        timeRange: (t) => t.latestFromInDays(query.variables.windowStartTime, lookingbackDays),
    })
    .toDynamic()
    .named("ClientOSDim");
```

### timeRange Options

| Method | Description | Example |
|--------|-------------|---------|
| `latestFromInDays(start, days)` | Latest snapshot within N days before start | Dimension lookups |
| `from(start).to(end)` | Explicit time range | Rolling window data |
| `t.from(query.variables.windowStartTime.addDays(1 - rollingDay))` | Dynamic lookback | 7/28-day rolling windows |

---

## readProfile() with Multiple Extensions

Chain multiple `withExtension()` calls to enrich profile data:

```typescript
import { readProfile } from "@labs/udm";
import { CommercialTenantV2 } from "@labs/udmcontracts";

const tenantProfile = readProfile(query, CommercialTenantV2, {
    timeRange: (r) => r.latestFromInDays(r.windowStartTime, 3),
})
    .withExtension("IDEAsMSSales", {
        timeRange: (r) => r.latestFromInDays(r.windowStartTime, 3),
    })
    .withExtension("IDEAsInternal", {
        timeRange: (r) => r.latestFromInDays(r.windowStartTime, 3),
    })
    .withExtension("IDEAsCALC", {
        timeRange: (r) => r.latestFromInDays(r.windowStartTime, 3),
    })
    .withExtension("IDEAsTenantCloudType", {
        timeRange: (r) => r.latestFromInDays(r.windowStartTime, 3),
    })
    .select(
        "OMSTenantId",
        "DimMSSalesGeo_AreaID",
        "IDEAsMSSales_v3_CustomerSegmentGroup",
        "IDEAsInternal_v4_IsTest",
        "IDEAsInternal_v4_IsMSFTTenant",
        "IDEAsCALC_v3_IsStrategicCustomer",
        "IDEAsTenantCloudType_v2_TenantCloudType",
    )
    .rename({
        DimMSSalesGeo_AreaID: "AreaID",
        IDEAsMSSales_v3_CustomerSegmentGroup: "CustomerSegmentGroup",
        IDEAsInternal_v4_IsTest: "IsTest",
        IDEAsInternal_v4_IsMSFTTenant: "IsMSFTTenant",
        IDEAsCALC_v3_IsStrategicCustomer: "IsStrategicCustomer",
        IDEAsTenantCloudType_v2_TenantCloudType: "TenantCloudType",
    })
    .toDynamic()
    .named("IDEAsTenantProfile");
```

### Common Profile Extensions

| Extension | Fields |
|-----------|--------|
| `IDEAsMSSales` | `CustomerSegmentGroup`, `AreaID`, etc. |
| `IDEAsInternal` | `IsTest`, `IsMSFTTenant` |
| `IDEAsCALC` | `IsStrategicCustomer` |
| `IDEAsTenantCloudType` | `TenantCloudType` |

---

## readProfile() with Consumer Profile

Read Consumer profile with UserDemographics extension:

```typescript
import { readProfile } from "@labs/udm";
import { ConsumerV2 } from "@labs/udmcontracts";

const userProfile = readProfile(query, ConsumerV2, {
    timeRange: (r) => r.latestFromInDays(r.windowStartTime, 3),
})
    .withExtension("UserDemographics", {
        timeRange: (r) => r.latestFromInDays(r.windowStartTime, 3),
    })
    .select(
        "UserId",
        "UserDemographics_v2_Country",
        "UserDemographics_v2_Age",
        "UserDemographics_v2_Gender",
    )
    .rename({
        UserDemographics_v2_Country: "Country",
        UserDemographics_v2_Age: "Age",
        UserDemographics_v2_Gender: "Gender",
    })
    .toDynamic()
    .named("UserProfile");
```

---

## LEFT OUTER HASH JOIN for Profile Enrichment

Join data with profile using LEFT OUTER HASH JOIN for efficient enrichment:

```typescript
const joinCode = `
EnrichedData =
    SELECT
        d.*,
        p.CustomerSegmentGroup ?? "Unknown" AS CustomerSegmentGroup,
        p.IsMSFTTenant ?? false AS IsMSFTTenant,
        p.IsStrategicCustomer ?? false AS IsStrategicCustomer,
        p.TenantCloudType ?? "Unknown" AS TenantCloudType
    FROM ActivityData AS d
    LEFT OUTER HASH JOIN TenantProfile AS p
    ON d.OMSTenantId == p.OMSTenantId;
`;
```

### JOIN Types Comparison

| JOIN Type | Description | Use Case |
|-----------|-------------|----------|
| `LEFT OUTER HASH JOIN` | Hash-based, efficient for large datasets | Profile enrichment |
| `LEFT OUTER JOIN` | Standard left join | Small to medium tables |
| `INNER JOIN` | Only matching rows | Filtering by existence |
| `LEFT SEMIJOIN` | Filter by existence only | SCD change detection |

---

## Multiple Profile Joins for Data Enrichment

Join data with multiple profile sources in a single activity:

```typescript
const enrichmentCode = `
// Step 1: Join with User Profile
WithUserProfile =
    SELECT
        d.*,
        up.Country ?? "Unknown" AS UserCountry,
        up.Age AS UserAge
    FROM ActivityData AS d
    LEFT OUTER HASH JOIN UserProfile AS up
    ON d.UserId == up.UserId;

// Step 2: Join with Tenant Profile
WithTenantProfile =
    SELECT
        d.*,
        tp.CustomerSegmentGroup ?? "Unknown" AS CustomerSegmentGroup,
        tp.IsMSFTTenant ?? false AS IsMSFTTenant
    FROM WithUserProfile AS d
    LEFT OUTER HASH JOIN TenantProfile AS tp
    ON d.OMSTenantId == tp.OMSTenantId;

// Step 3: Join with Geo Profile
FinalEnriched =
    SELECT
        d.*,
        gp.Region ?? "Unknown" AS GeoRegion,
        gp.SubRegion ?? "Unknown" AS GeoSubRegion
    FROM WithTenantProfile AS d
    LEFT OUTER HASH JOIN GeoProfile AS gp
    ON d.GeoId == gp.GeoId;
`;
```

---

## Profile Extension Field Naming Convention

Profile extension fields follow a naming pattern:

```
{ExtensionName}_{version}_{FieldName}
```

Examples:
- `IDEAsMSSales_v3_CustomerSegmentGroup`
- `IDEAsInternal_v4_IsMSFTTenant`
- `UserDemographics_v2_Country`

Use `.rename()` to simplify field names after selection:

```typescript
.rename({
    IDEAsMSSales_v3_CustomerSegmentGroup: "CustomerSegmentGroup",
    IDEAsInternal_v4_IsMSFTTenant: "IsMSFTTenant",
})
```

---

## Rolling Window Time Range Pattern

Read data for rolling windows (7-day, 28-day):

```typescript
// For RL7 (7-day rolling window)
const inputData = query.read(inputView, {
    timeRange: (t) => t
        .from(query.variables.windowStartTime.addDays(1 - 7))
        .to(query.variables.windowEndTime),
}).named("InputData");

// For RL28 (28-day rolling window)
const inputDataRL28 = query.read(inputView, {
    timeRange: (t) => t
        .from(query.variables.windowStartTime.addDays(1 - 28))
        .to(query.variables.windowEndTime),
}).named("InputDataRL28");
```

### Rolling Window Configuration

| Window | Days | Formula |
|--------|------|---------|
| RL1 (Daily) | 1 | `addDays(0)` to `windowEndTime` |
| RL7 (Weekly) | 7 | `addDays(1 - 7)` to `windowEndTime` |
| RL28 (Monthly) | 28 | `addDays(1 - 28)` to `windowEndTime` |
