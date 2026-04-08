# Dynamic SCOPE Patterns

Patterns for dynamic SCOPE generation using TypeScript template literals, custom C# code, and parameterized queries.

---

## Dynamic SCOPE Generation with Template Literals

Use TypeScript template literals to generate dynamic SCOPE code with parameterized dimensions and logic.

### Pattern: Dynamic Dimension Selection

```typescript
function businessLogic(entity: "Tenant" | "Product", appFilter: string, rollingDay: number): string {
    // Build dimensions array based on entity type
    const dimensions: string[] = [
        ...(entity === "Tenant" ? ["OMSTenantId"] : []),
        "ProductKey",
        "AppPlatformKey",
        "ClientOSKey",
        ...(entity === "Product" ? ["AudienceKey", "CustomerSegmentGroupKey", "IsMSFTTenantKey"] : []),
    ];

    return `
OutputData =
    SELECT
        ${dimensions.join(", ")},
        SUM(ActionCount) AS TotalActions
    FROM InputData
    GROUP BY ${dimensions.join(", ")};
`;
}
```

### Key Techniques

| Technique | Description | Example |
|-----------|-------------|---------|
| Spread operator | Conditionally include dimensions | `...(entity === "Tenant" ? ["OMSTenantId"] : [])` |
| `join(", ")` | Convert array to comma-separated string | `dimensions.join(", ")` |
| Template literals | Embed expressions in SCOPE | `SELECT ${dims.join(", ")} FROM ...` |
| String interpolation | Dynamic column aliases | `\`A.${dim}\`` |

---

## Custom C# Code in SCOPE (#CS...#ENDCS)

Embed custom C# utility classes in SCOPE scripts:

```typescript
const scopeWithCSharp = `
// Main SCOPE logic
BinnedData =
    SELECT
        ${dimensions.join(", ")},
        Utilities.FloorToMinutes(Time, 10) AS Bin,
        COUNT(*) AS TotalCount,
        COUNTIF(HasErrors) AS ErrorCount
    FROM InputData;

DowntimeMetrics =
    SELECT
        ${dimensions.join(", ")},
        SUM((double)ErrorCount / (double)TotalCount * 10.0) AS MinutesOfDowntime
    FROM BinnedData;

#CS
public class Utilities
{
    /// <summary>
    /// Floors a DateTime to the nearest interval of N minutes
    /// </summary>
    public static DateTime FloorToMinutes(DateTime dateTime, int intervalMinutes)
    {
        int minutes = (dateTime.Minute / intervalMinutes) * intervalMinutes;
        return new DateTime(
            dateTime.Year,
            dateTime.Month,
            dateTime.Day,
            dateTime.Hour,
            minutes,
            0,
            dateTime.Kind
        );
    }
}
#ENDCS
`;
```

### C# Code Guidelines

| Guideline | Description |
|-----------|-------------|
| Location | Place `#CS...#ENDCS` block at end of SCOPE script |
| Scope | Classes are available throughout the SCOPE script |
| Namespaces | Can reference `System`, `System.Linq`, etc. |
| Static methods | Preferred for utility functions |
| Documentation | Use XML doc comments for clarity |

---

## ScopeActivity Constructor with References Pattern

Configure ScopeActivity with DLL references and resources:

```typescript
import { ScopeActivity, ScopeActivityQuery } from "@nitro/nitro";

class MyMetricsActivity extends ScopeActivity {
    constructor(
        readonly props: MyProps,
        readonly entity: "Tenant" | "Product",
        readonly rollingDay: 1 | 7 | 28,
    ) {
        super({
            name: `MyMetric_${entity === "Tenant" ? "TU" : "PU"}_RL${rollingDay}_Act`,
            tokens: props.pipelineSetting.tokenAllocation + (entity === "Product" ? 150 : 100),
            nebulaArguments: "-buckets 2000",
            references: [
                { library: "Internal.IDEAs.UdmPoCDimensionProcessor.dll" },
                { library: "Internal.IDEAs.Metrics.AppHierarchyMerged.dll" },
                { library: "Microsoft.IDEAs.CoreData.Dimensions.dll" },
                { library: "IDEAs.Internal.UsageOutcomeUtils.dll" },
                { library: "System.Data.HashFunction.MurmurHash.dll" },
                { library: "System.Data.HashFunction.Interfaces.dll" },
                { library: "System.Data.HashFunction.Core.dll" },
            ],
            resources: [`../../../../../UDM_POC/customDimensionRuleFile/MyAppHierarchyRule.json`],
        });
    }

    definition(query: ScopeActivityQuery): void {
        // Activity implementation
    }
}
```

### Activity Configuration Reference

| Option | Type | Description |
|--------|------|-------------|
| `name` | string | Dynamic naming based on parameters |
| `tokens` | number | Token allocation (can be computed) |
| `nebulaArguments` | string | Nebula-specific arguments |
| `references` | array | DLL references for SCOPE runtime |
| `resources` | array | JSON/config file resources |

---

## TypeScript Function for Reusable SCOPE Logic

Create reusable functions that generate SCOPE strings for common operations:

```typescript
function createFilter(productKey: string): string {
    return `
productKey.Contains("${productKey}")
    `;
}

function generateAggregation(dimensions: string[], measures: string[]): string {
    const dimStr = dimensions.join(", ");
    const aggStr = measures.map(m => `SUM(${m}) AS ${m}`).join(", ");
    
    return `
OutputData =
    SELECT
        ${dimStr},
        ${aggStr}
    FROM InputData
    GROUP BY ${dimStr};
    `;
}
```

### Benefits

| Benefit | Description |
|---------|-------------|
| **Reusability** | Same logic across multiple activities |
| **Type safety** | TypeScript validates parameters before runtime |
| **Testing** | Can unit test SCOPE generation functions |
| **Maintainability** | Single place to update common patterns |

---

## Empty Dataset Generation Pattern

Generate empty datasets with correct schema for edge cases:

```typescript
const generateEmptyDataset = (dimensions: string[]): string => `
EmptyResult =
    SELECT
        ${dimensions.map(dim => 
            `default(${dim === "OMSTenantId" ? "string" : 
                       dim.endsWith("Key") && (dim.includes("IsMSFT") || dim.includes("IsStrategic")) 
                           ? "int" : "long"}) AS ${dim}`
        ).join(", ")},
        default(double?) AS MetricValue
    FROM (VALUES (0)) AS _
    WHERE false;
`;
```

### Schema Type Mapping

| Column Pattern | SCOPE Type |
|----------------|------------|
| `OMSTenantId` | `string` |
| `*Key` (dimension keys) | `long` |
| `IsMSFT*Key`, `IsStrategic*Key` | `int` |
| Metrics/measures | `double?` |

---

## query.code() with Multiple Inputs and Outputs

Pass multiple dimension tables and get typed output:

```typescript
definition(query: ScopeActivityQuery): void {
    // Read main data
    const inputData = query.read(inputView, {
        timeRange: (t) => t.from(query.variables.windowStartTime.addDays(1 - this.rollingDay))
                          .to(query.variables.windowEndTime),
    }).named("InputData");

    // Read multiple dimension tables
    const productDim = query.read(PLSCoreDimensionsContracts.IDEASProduct_v1, { ... }).toDynamic().named("ProductDim");
    const clientOSDim = query.read(PLSCoreDimensionsContracts.IDEASClientOS_v2, { ... }).toDynamic().named("ClientOSDim");
    const tenantProfile = readProfile(query, CommercialTenantV2, { ... }).toDynamic().named("TenantProfile");

    // Execute SCOPE with all inputs
    const result = query.code(
        generateBusinessLogic(this.entity, this.appFilter, this.rollingDay),
        {
            InputData: inputData,
            ProductDim: productDim,
            ClientOSDim: clientOSDim,
            TenantProfile: tenantProfile,
        },
        { OutputDataset: outputDataset.schema }
    );

    query.write(result.OutputDataset.toDynamic(), outputDataset);
}
```

### query.code() Signature

```typescript
query.code(
    scopeScript: string,                    // SCOPE script text
    inputs: Record<string, DataInterface>,  // Named input datasets
    outputs: Record<string, Schema>         // Named output schemas
): Record<string, DataInterface>            // Returns typed outputs
```
