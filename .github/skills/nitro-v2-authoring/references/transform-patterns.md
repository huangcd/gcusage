# Transform Patterns

Patterns for data transformations, computed columns, grouping, joining, and reusable transforms.

---

## Adding Computed Columns

### withColumn (Single Column)

```typescript
data.withColumn("fullName", row => row.firstName.concat(" ").concat(row.lastName))
```

### withColumns (Multiple Columns)

```typescript
data.withColumns((cols, lang) => ({
  IsReturning: lang.case(cols.long("OutcomeId").eq(1), lang.true).else(lang.false),
  IsNew: lang.case(cols.long("OutcomeId").eq(2), lang.true).else(lang.false),
  StatusLabel: lang.case(cols.bool("IsActive"), lang.string.literal("Active"))
    .else(lang.string.literal("Inactive")),
}))
```

---

## Conditional Logic with lang.case

```typescript
// Simple case
lang.case(condition, trueValue).else(falseValue)

// Multi-branch case (like CASE WHEN ... WHEN ... ELSE)
lang.case(cols.long("Amount").gt(1000), lang.string.literal("High"))
  .case(cols.long("Amount").gt(500), lang.string.literal("Medium"))
  .else(lang.string.literal("Low"))

// Case with boolean result
lang.case(cols.string("Status").eq("active"), lang.true).else(lang.false)
```

---

## Grouping and Aggregation

```typescript
// GroupBy with specific columns
data.groupBy(["TenantId", "ProductKey"], agg => ({
  UserCount: agg.countDistinct("UserId"),
  TotalEvents: agg.sum("EventCount"),
  AvgDuration: agg.avg("Duration"),
}))

// GroupBy all except specific columns
data.groupByExcept("UserId", agg => ({
  UserCount: agg.countDistinct("UserId"),
}))

// Pure aggregation (no grouping key)
data.groupBy(agg => ({
  TotalCount: agg.count(),
}))
```

---

## Joining Data

```typescript
// Inner join with condition
mainData.join(
  referenceData.toDynamic(),
  "ref",  // alias for right side
  (left, right) => left.string("KeyColumn").eq(right.string("KeyColumn")),
  "inner"
)

// Left outer join with multiple conditions
mainData.join(
  referenceData.toDynamic(),
  "policy",
  (main, policy) => lang.and(
    main.string("LicensingACID").eq(policy.string("LicensingAcid")),
    main.string("AppMajorVersion").eq(policy.string("OfficeVersionMajor"))
  ),
  "leftOuter"
)

// Rename joined columns after join
.rename({
  "policy.IsPerpetual": "EnrichedIsPerpetual",
  "policy.IsSubscription": "EnrichedIsSubscription",
})
.selectExcept("policy.OfficeVersionMajor", "policy.LicensingAcid")
```

### Join Types

| Join Type | Value |
|-----------|-------|
| Inner | `"inner"` |
| Left Outer | `"leftOuter"` |
| Right Outer | `"rightOuter"` |
| Full Outer | `"fullOuter"` |
| Left Semi | `"leftSemi"` |
| Left Anti | `"leftAntisemi"` |

### Advanced Join Options

```typescript
// Join with skewJoin hint and merge algorithm
mainData.join(
    referenceData,
    "Profile",
    (usage, profile) => usage.string("UserId").eq(profile.string("UserId")),
    "leftOuter",
    {
        skewJoin: {
            skew: "fromLeft",           // "fromLeft", "fromBoth"
            repartition: "fullJoin",    // "fullJoin", "splitBroadcastJoin"
        },
        algorithm: query.context.partition === "ROW" ? "merge" : undefined,
    }
)
```

**skewJoin Options:**
| Option | Values | Description |
|--------|--------|-------------|
| `skew` | `"fromLeft"`, `"fromBoth"` | Which side has skewed data |
| `repartition` | `"fullJoin"`, `"splitBroadcastJoin"` | Repartition strategy |

**algorithm Option:**
| Value | Use Case |
|-------|----------|
| `"merge"` | Use merge join (efficient for sorted data) |
| `undefined` | Default join algorithm |

---

## crossJoin Pattern

```typescript
// Cross join (Cartesian product)
data.crossJoin(lookupTable, "lookup")
    .withColumns((cols, lang) => ({
        Combined: cols.string("field").concat(cols.string("lookup.suffix"))
    }))
```

---

## Literal Values

```typescript
// String literals
lang.string.literal("text")
lang.string.empty          // Empty string ""

// Numeric literals
lang.long.literal(0)
lang.long.literal(42)
lang.int.literal(100)
lang.double.literal(3.14)

// Boolean literals
lang.true
lang.false

// Default values
lang.string.defaultValue   // null for strings
lang.long.defaultValue     // 0 for longs
lang.int.defaultValue      // 0 for ints
```

---

## Working with Dynamic Types

```typescript
// Convert to dynamic for flexible operations
data.toDynamic()

// Access typed columns in dynamic context
cols.string("ColumnName")    // Access as string
cols.long("ColumnName")      // Access as long
cols.bool("ColumnName")      // Access as bool
cols.dateTime("ColumnName")  // Access as DateTime
```

---

## Parameters and Variables

### Defining Parameters

```typescript
import { Parameters, param } from "@nitro/nitro";

class MyParameters extends Parameters {
  StartDate = param.windowStartTime();
  EndDate = param.windowEndTime();
}
```

### Using Query Variables

```typescript
// Window time variables
query.variables.windowStartTime
query.variables.windowEndTime

// Date arithmetic
query.variables.windowEndTime.addDays(-1)
query.variables.windowStartTime.year
query.variables.windowStartTime.month
query.variables.windowStartTime.endOfMonth().addDays(1)
```

---

## Reading Data with Time Ranges

```typescript
// Read with time range
query.read(inputDataset, {
  timeRange: (t) => t.from(t.windowStartTime).to(t.windowEndTime),
  variableName: "MyInput",
})

// Conditional read based on time
query.read(inputDataset, {
  timeRange: (t) => t.from(t.windowStartTime).to(t.windowEndTime),
  condition: query.variables.windowStartTime.year
    .eq(query.variables.windowEndTime.addDays(-1).year)
    .and(query.variables.windowStartTime.month
      .eq(query.variables.windowEndTime.addDays(-1).month)),
  variableName: "SameMonthData",
})
```

---

## Naming Transforms

Use `.named()` to give transforms readable names in generated SCOPE:

```typescript
const input = query.read(dataset)
  .select("col1", "col2")
  .named("FilteredInput");
```

---

## Reusable TransformUnit Pattern

The `TransformUnit` class enables creating reusable, type-safe transformation units.

### Basic TransformUnit

```typescript
import { Schema, column } from "@nitro/nitro";

class SurfaceNameSchema extends Schema {
    SurfaceName = column.string("None", { description: "Unified surface name" });
}

const addSurfaceName = new TransformUnit<SurfaceNameSchema, [], {}>(
    (query, input) => {
        return input.withColumns((cols, lang) => ({
            SurfaceName: lang.string.defaultValue,
        }));
    },
    new SurfaceNameSchema(),  // Added columns
    [],                        // Removed columns
    {}                         // Required columns
);

// Usage
const enriched = addSurfaceName.transform(query, inputData);
```

### Chaining TransformUnits

```typescript
const step1 = new TransformUnit<Schema1, [], {}>(/* ... */);
const step2 = new TransformUnit<Schema2, [], Schema1>(/* ... */);
const step3 = new TransformUnit<Schema3, ["TempCol"], Schema2>(/* ... */);

// Chain together
const pipeline = step1.chain(step2).chain(step3);
const result = pipeline.transform(query, inputData);
```

### TransformUnit Best Practices

| Practice | Description |
|----------|-------------|
| Use Schema classes | Define Added columns as Schema classes for clear documentation |
| Use `as const` for removedColumns | Ensures TypeScript infers literal tuple types |
| Chain related transforms | Use `.chain()` to compose reusable pipelines |
| Name your transforms | Pass a `name` parameter for better error messages |

### TransformUnit Type Helpers

```typescript
// Flatten - Improves IntelliSense display for complex types
export type Flatten<T> = { [K in keyof T]: T[K] } & {};

// Extract output schema from a TransformUnit
export type TransformOutput<T extends TransformUnit<any, any, any>> = 
    T extends TransformUnit<infer Added, any, any> ? Added : never;

// Extract required columns from a TransformUnit
export type TransformRequired<T extends TransformUnit<any, any, any>> = 
    T extends TransformUnit<any, any, infer Required> ? Required : never;
```

### createTransformUnit Factory Function

Use `createTransformUnit()` for automatic type inference (avoids declaring types twice):

```typescript
// Before: declare types twice
const transform = new TransformUnit<AddedSchema, ["OldCol"], RequiredSchema>(
    transformFunc,
    new AddedSchema(),
    ["OldCol"],
    new RequiredSchema()
);

// After: types inferred automatically
const transform = createTransformUnit(
    transformFunc,
    new AddedSchema(),        // TAdded inferred
    ["OldCol"] as const,      // TRemoved inferred (use 'as const'!)
    new RequiredSchema()      // TRequired inferred
);
```

### TransformUnit with Required Columns

```typescript
// Define required input columns for compile-time type checking
type MyRequiredColumns = {
    ProductEntryPoint: Column<StringType>;
    Application: Column<StringType>;
};

const enrichTransform = new TransformUnit<EnrichedColumns, ["OldColumn"], MyRequiredColumns>(
    (query, input) => {
        return input.toDynamic()
            .withColumns((c, l) => ({
                CopilotEntryPoint: c.string("ProductEntryPoint"),  // compile-time safe!
            }));
    },
    new EnrichedColumns(),
    ["OldColumn"],
    {} as MyRequiredColumns  // Required columns schema
);

// This will COMPILE ERROR if inputData doesn't have ProductEntryPoint and Application
enrichTransform.transform(query, inputData);
```

### Advanced TransformUnit with query.code Integration

For complex transformations that mix Transform API with SCOPE UDF calls:

```typescript
// Define Added schema
class CudCuudAddedSchema extends Schema {
    CopilotEntryPoint = column.string("None");
    GroundingType = column.string("None");
    AgentInvocationType = column.string("None");
}

// Define required input columns with types
const cudCuudRequiredColumns = {
    ProductEntryPoint: column.string("None"),
    Application: column.string("None"),
    AgentExtendedData: column.array(
        new ObjectType("STRUCT<AppKind:string, AppId:string>", false),
        "None"
    ),
};

// Use createTransformUnit for type inference
export const cudCuudtransform = createTransformUnit(
    (query, input) => {
        // First: Apply Transform API operations
        const buildInTransform = input.withColumns((c, l) => ({
            CopilotEntryPoint: l
                .case(c.ProductEntryPoint.startsWith("OutlookDAB_"), l.string.literal("DAB"))
                .else(c.ProductEntryPoint),
            GroundingType: l
                .case(c.Application.eq("BizChat For Work"), l.string.literal("Work"))
                .case(c.Application.eq("BizChat For Web"), l.string.literal("Web"))
                .else(l.string.literal("Not Applicable")),
        }));

        // Second: Use query.code for UDF calls that Transform doesn't support
        return query.code(
            `USING Internal.IDEAs.CUUD.Utils;
             columnEnrichedByCode = SELECT *, 
                 CUUDHelper.GetAgentInvocationTypeColumn(AgentExtendedData) AS AgentInvocationType 
             FROM columnEnriched;`,
            { columnEnriched: buildInTransform },
            { columnEnrichedByCode: new SchemaBuilder()
                .add(new CudCuudAddedSchema())
                .toSchema() }
        ).columnEnrichedByCode.named("CudCuudColumnEnriched");
    },
    new CudCuudAddedSchema(),
    [] as const,        // No removed columns
    cudCuudRequiredColumns
);
```

### TransformUnit Runtime Validation Rules

| Rule | Description |
|------|-------------|
| Rule 1 | Added and removed columns cannot conflict (same column in both) |
| Rule 2 | All added columns must be present in output schema |
| Rule 3 | All removed columns must be absent from output schema |
| Rule 4 | Required columns must exist in input at runtime |

---

## ColumnsTransform Pattern

The `ColumnsTransform` class provides a modular way to configure column and dimension enrichment logic separately.

### Basic ColumnsTransform Usage

```typescript
import { ColumnsTransform } from "./reusabletransform";

const ct = new ColumnsTransform()
    .addCol("IsInternalUser", (c, l) => 
        l.case(c.string("UserType").eq(l.string.literal("internal")), l.bool.true)
         .else(l.bool.false)
    )
    .addCol("NormalizedStatus", (c, l) =>
        l.case(c.string("Status").isNullOrWhiteSpace(), l.string.literal("Unknown"))
         .else(c.string("Status"))
    );

// Apply column transforms
const enriched = ct.transformCols(sourceTransform);
```

### Adding Dimension Enrichment

```typescript
const ct = new ColumnsTransform()
    .addCol("IsActive", (c, l) => l.case(c.long("ActiveCount").gt(0), l.true).else(l.false))
    .addDims(
        (query, trans) => profileEnrich(query, trans, { 
            userProfileAttributes: { IsInternalUser: "IsMsftInternal" } 
        }), 
        "IsMsftInternal"
    );

// Apply in sequence
const columnEnriched = ct.transformCols(sourceTransform);
const finalResult = ct.transformDims(query, columnEnriched);
```

### Adding Columns via query.code

For complex logic that requires raw SCOPE, use `addColByCode`:

```typescript
ct.addColByCode(
    "ComplexCalculation",
    column.long(),
    `columnEnrichedByCode = SELECT *, ComplexUDF(Field1, Field2) AS ComplexCalculation FROM columnEnriched;`
)
```

### ColumnsTransform vs TransformUnit

| Feature | ColumnsTransform | TransformUnit |
|---------|------------------|---------------|
| Column additions | Via `addCol()` fluent API | Via schema class |
| Column removals | Not supported | Via `removedColumns` array |
| Required columns | Not type-checked | Compile-time type checking |
| Dimension enrichment | Via `addDims()` | Via transform function |
| Chaining | Fluent builder pattern | `.chain()` method |
| Validation | None | Runtime schema validation |
| Best for | Simple column additions | Complex reusable pipelines |

### Real-World ColumnsTransform Example (CUUD)

```typescript
// Complex transform with many column enrichments and dimension joins
export const cudCUUDTransform = new ColumnsTransform<SourceSchema, DestSchema>()
    // Column enrichments using addCol
    .addCol("CopilotEntryPoint", (c, l) =>
        l.case(
            c.ProductEntryPoint.startsWith("OutlookDAB_").or(
                c.SurfaceName.isNullOrWhiteSpace().not().and(c.SurfaceName.contains("Dynamic Action Button"))
            ),
            l.string.literal("DAB")
        ).else(c.ProductEntryPoint)
    )
    .addCol("GroundingType", (c, l) =>
        l.case(c.Application.eq("BizChat For Work"), l.string.literal("Work"))
         .case(c.Application.eq("BizChat For Web"), l.string.literal("Web"))
         .else(l.string.literal("Not Applicable"))
    )
    .addCol("IsSUA", (c) => c.IsSUA.cast(new BooleanType(true)))
    
    // Complex column via SCOPE code
    .addColByCode(
        "AgentInvocationType",
        column.string("None"),
        `USING Internal.IDEAs.CUUD.Utils;
         columnEnrichedByCode = SELECT *, CUUDHelper.GetAgentInvocationTypeColumn(AgentExtendedData) AS AgentInvocationType FROM columnEnriched;`
    )
    
    // Multiple dimension enrichments
    .addDims((q, t) => {
        // Read dimension mappings
        const appPlatformMapping = q.read(DimMap_AppPlatform_Int_V1!, {
            timeRange: (range) => range.latestFromInDays(range.windowEndTime, 3),
        });
        const osNameMapping = q.read(DimMap_ClientOS_Int_V1!, {
            timeRange: (range) => range.latestFromInDays(range.windowEndTime, 3),
        });
        
        // Use SCOPE module for dimension joining
        return q.code(
            `MODULE "/path/to/StandardDimensionModule.module";
             USING Internal.IDEAs.UsageDataPlatform.StandardDimension;
             
             appPlatformEnriched = SELECT * FROM (
                 UsageStackStandardDimensionModule.NumericDimensionJoin(
                     inputRowSet=columnEnriched,
                     udmDimMapRowSet=appPlatformMapping,
                     joinKey="HashKey",
                     udmDimKey="AppPlatformKey",
                     broadcastJoin=true
                 )
             );`,
            { columnEnriched: t, appPlatformMapping, osNameMapping },
            { udmDimEnriched: outputSchema }
        ).udmDimEnriched.toDynamic();
    }, "AppPlatformKey", "OSKey", "DeviceTypeKey")
```

---

## Dynamic Attribute Filtering Pattern

Create views with runtime-configurable dimension filtering:

```typescript
class DynamicFilterParams extends Parameters {
    StartTime = param.windowStartTime();
    EndTime = param.windowEndTime();
    Attributes = param.string({ defaultValue: "", nullable: false });  // e.g., "AppPlatformKey,OSKey"
}

// Filter based on which attributes user wants
data.where((cols, lang) => {
    return lang.or(
        query.variables.Attributes.contains("AppPlatformKey"),
        cols.long("AppPlatformKey").eq(/* AllUp value */)
    );
})
```

---

## AllUpLongKey Transform Pattern

Apply dimension long key transformations with AllUp support:

```typescript
const result = query.applyUDMTransform(
    "DimensionLongKeyTransform",
    { convertValues: { AllUpLongKey: "AllUp" } },
    inputData.toDynamic(),
    new OutputSchema(),
    "result_name"
);
```

---

## Dimension Enrichment with applyDimensionTransform

The `applyDimensionTransform` function provides a pipeline-based approach for enriching data with multiple dimension columns through mapping joins.

### Basic Dimension Enrichment

```typescript
import { applyDimensionTransform, MappingJoinProps } from "./utils";
import { DimMap_ProductCategory_Int_V1 } from "@alwaysOn/exposeViews/DimMap_ProductCategory_V1";

// Define dimension mapping configuration
const configs: MappingJoinProps[] = [
    {
        dataInterface: DimMap_ProductCategory_Int_V1!,
        joinMethod: "Hash",                          // Hash for single computed key, Direct for multi-key
        mappingTableJoinKeys: ["ProductCategoryKey"],
        joinKeys: ["ProductCategory"],               // Source columns to join on
        dimensionKey: "StandardizedProductCategory", // Output column name
        type: new StringType(false),
        isBroadcastJoin: true,                       // Recommended for small dimension tables
        defaultValue: "string.Empty",                // COALESCE default when no match
    },
];

// Apply dimension enrichment
const enriched = applyDimensionTransform(configs, sourceData, query);
```

### MappingJoinProps Configuration

| Property | Type | Description |
|----------|------|-------------|
| `dataInterface` | `ScopeView \| ScopeConnector` | The dimension mapping table |
| `joinMethod` | `"Hash" \| "Direct"` | Hash for hash-based joins (single key), Direct for multi-key |
| `mappingTableJoinKeys` | `string[]` | Column names in mapping table to join on |
| `mappingTableSourceKey` | `string?` | Source column name in mapping table (defaults to dimensionKey) |
| `joinKeys` | `string[]` | Column names in source data to join on |
| `dimensionKey` | `string` | Name of dimension column to add to result |
| `type` | `NumberType \| StringType` | Data type for join key comparison |
| `isBroadcastJoin` | `boolean?` | Use broadcast join (recommended for small dimension tables < 100MB) |
| `defaultValue` | `string?` | Default value when dimension lookup fails (applied via COALESCE) |

### Hash Join vs Direct Join

| Join Method | Use Case | Key Handling |
|-------------|----------|--------------|
| **Hash** | Multiple source columns → single hash key | Computes hash using `DimensionUtils.ComputeHashForStringArray()` |
| **Direct** | Direct column-to-column join | Supports multiple join keys |

```typescript
// Hash join example - joins on computed hash of multiple columns
{
    joinMethod: "Hash",
    mappingTableJoinKeys: ["FeatureHashKey"],
    joinKeys: ["FeatureName", "SubFeature"],  // Multiple columns hashed
    dimensionKey: "FeatureId",
}

// Direct join example - joins directly on column values
{
    joinMethod: "Direct",
    mappingTableJoinKeys: ["LanguageCode"],
    joinKeys: ["UserLanguage"],
    dimensionKey: "LanguageId",
}
```

### Multiple Dimension Enrichment Pipeline

```typescript
const dimensionConfigs: MappingJoinProps[] = [
    {
        dataInterface: DimMap_ProductCategory_Int_V1!,
        joinMethod: "Hash",
        mappingTableJoinKeys: ["ProductCategoryKey"],
        joinKeys: ["ProductCategory"],
        dimensionKey: "StandardizedProductCategory",
        type: new StringType(false),
        isBroadcastJoin: true,
        defaultValue: "string.Empty",
    },
    {
        dataInterface: DimMap_ProductName_Int_V1!,
        joinMethod: "Hash",
        mappingTableJoinKeys: ["ProductNameKey"],
        joinKeys: ["OriginalProductName"],
        dimensionKey: "ProductName",
        type: new StringType(false),
        isBroadcastJoin: true,
        defaultValue: "string.Empty",
    },
    {
        dataInterface: DimMap_DeploymentRing_Int_V1!,
        joinMethod: "Hash",
        mappingTableJoinKeys: ["DeploymentRingKey"],
        joinKeys: ["OriginDeploymentRing"],
        dimensionKey: "DeploymentRing",
        type: new StringType(false),
        isBroadcastJoin: true,
        defaultValue: "string.Empty",
    },
];

const dimensionEnriched = applyDimensionTransform(dimensionConfigs, inputData, query);
```

### Creating Reusable Dimension TransformUnit

```typescript
import { createTransformUnit } from "./reusabletransform";

// Schema for columns added by dimension transform
class MaterializedDimensionAddedSchema extends Schema {
    StandardizedProductCategory = column.string("None");
    ProductName = column.string("None");
    CopilotSurface = column.string("None");
    InputMethod = column.string("None");
    UserLicenseType = column.string("None");
    DeploymentRing = column.string("None");
}

// Required input columns
const materializedDimensionRequiredColumns = {
    ProductCategory: column.string("None"),
    ProductName: column.string("None"),
    CopilotSurface: column.string("None"),
    InputMethod: column.string("None"),
    UserLicenseType: column.string("None"),
    OriginDeploymentRing: column.string("None"),
};

export const dimensionTransform = createTransformUnit(
    (query, input) => {
        // Rename columns to preserve original values for join logic
        const inputData = input
            .rename({
                CopilotSurface: "OriginalCopilotSurface",
                ProductName: "OriginalProductName",
            })
            .named("MaterializedInput");

        // Apply dimension transformations
        const dimensionEnriched = applyDimensionTransform([
            {
                dataInterface: DimMap_ProductCategory_Int_V1!,
                joinMethod: "Hash",
                mappingTableJoinKeys: ["ProductCategoryKey"],
                joinKeys: ["ProductCategory"],
                dimensionKey: "StandardizedProductCategory",
                type: new StringType(false),
                isBroadcastJoin: true,
                defaultValue: "string.Empty",
            },
            // ... additional dimensions
        ], inputData, query);

        // Remove renamed columns and return
        const result = dimensionEnriched
            .selectExcept("OriginalCopilotSurface", "OriginalProductName")
            .named("dimensionEnrichedFinish");

        return result;
    },
    new MaterializedDimensionAddedSchema(),
    [] as const,
    materializedDimensionRequiredColumns,
    "Dimension Transform"
);

// Usage
const enriched = dimensionTransform.transform(query, materializedData);
```

### safeCloneColumn Utility

When building dynamic schemas from transform columns, use `safeCloneColumn` to avoid circular type references:

```typescript
import { safeCloneColumn, safeCloneColumns } from "./utils";

// Clone a single column with fresh type instance
const cloned = safeCloneColumn({ name: "MyColumn", type: existingColumn.type });

// Clone all columns from a transform
const clonedColumns = safeCloneColumns(transform.columns);

// Build schema from cloned columns
const outputSchema = new SchemaBuilder(clonedColumns)
    .add({ NewColumn: column.string("None") })
    .toSchema();
```

### Converting DynamicTransform Back to Static Schema

After `applyDimensionTransform`, convert back to statically-typed Transform:

```typescript
const staticResult = query.code(
    `result = SELECT * FROM dimensionEnrichedFinish;`,
    {
        dimensionEnrichedFinish: dimensionEnriched,
    },
    {
        result: new SchemaBuilder(
            input.columns
                .filter(c => !["CopilotSurface", "InputMethod"].includes(c.name))
                .map(c => new NamedColumn(c.name, c.type, "None", undefined, undefined))
        )
        .add({
            StandardizedProductCategory: column.string("None"),
            ProductName: column.string("None"),
            DeploymentRing: column.string("None"),
        })
        .toSchema(),
    }
).result;
```

### applyDimensionTransform Internals

The function processes dimension enrichment in stages:

1. **Hash Key Creation**: For hash-based joins, computes hash keys using `DimensionUtils.ComputeHashForStringArray()`
2. **Join Operations**: Performs left outer joins with each dimension mapping table
3. **Default Value Application**: Applies COALESCE for any configured default values

```typescript
// Internal hash key generation (generated SCOPE code)
`USING Internal.IDEAs.UsageDataPlatform.StandardDimension;
hashed = SELECT *, 
    DimensionUtils.ComputeHashForStringArray(FeatureName, SubFeature) AS FeatureId_JoinHashKey
FROM dynamicSource;`
```

---

## Advanced withColumns Patterns

### Substring Extraction

```typescript
.withColumns((cols, lang) => ({
    // Extract substring after prefix "OutlookDAB_" (index 11)
    ApplicationSurface: lang
        .case(
            cols.ProductEntryPoint.startsWith("OutlookDAB_"),
            // substring(startIndex, length) - startIndex is 11, length is total - 11
            cols.ProductEntryPoint.substring(11, cols.ProductEntryPoint.length.sub(11))
        )
        .else(cols.ProductCategory),
}))
```

### Null Array Initialization with Cast

```typescript
.withColumns((cols, lang) => ({
    // Initialize null array with specific complex type
    ResponseActionList: lang.object
        .literal(
            "ARRAY<STRUCT<Timestamp:DateTime?, Version:string, EventType:string>>",
            null
        )
        .cast(
            new ArrayType(
                new ObjectType(
                    "STRUCT<Timestamp:DateTime?, Version:string, EventType:string>",
                    false
                ),
                false
            )
        ),
}))
```

### Cast to Nullable Type

```typescript
.withColumns((cols, lang) => ({
    // Cast boolean to nullable boolean
    IsSUA: cols.IsSUA.cast(new BooleanType(true)),  // true = nullable
}))
```

### Chained Conditional with String Methods

```typescript
.withColumn("ChatFTRType", (cols, lang) =>
    lang
        .case(
            cols.RequestPerfSegments
                .isNullOrWhiteSpace()
                .not()
                .and(cols.RequestPerfSegments.contains("Scenario-Express"))
                .and(cols.RequestPerfSegments.contains("SubScenario-Default"))
                .and(cols.ModelClassification.contains("REASONING_MODEL").not()),
            lang.string.literal("ExpressChat")
        )
        .else(lang.string.defaultValue)
)
```

---

## Advanced GroupBy Patterns

### GroupBy with Max Custom Expression

Use `agg.max()` with a custom expression function for conditional aggregation:

```typescript
.groupBy(["TurnLevelCorrelationId"], (agg) => ({
    RequestPerfSegments: agg.max("RequestPerfSegments"),
    // Custom expression: replace null/empty with empty string, then take MAX
    ModelClassification: agg.max((c, l) => 
        l.case(c.ModelClassification.isNullOrEmpty(), l.string.literal(""))
         .else(c.ModelClassification)
    ),
}))
```

### GroupBy for Deduplication with Select

```typescript
// Deduplicate and extract specific columns for a lookup table
const deduped = input
    .groupBy(["TurnLevelCorrelationId"], (agg) => ({
        RequestPerfSegments: agg.max("RequestPerfSegments"),
        ModelClassification: agg.max("ModelClassification"),
    }))
    .withColumn("ChatFTRType", /* expression */)
    .select("TurnLevelCorrelationId", "ChatFTRType")  // Keep only needed columns
    .named("ChatFTRTypeDeduped");
```

---

## Transform Chaining with .chain() Method

Build complex pipelines by chaining multiple TransformUnits:

### Basic Chaining

```typescript
import { createTransformUnit } from "./reusabletransform";

// Define individual transforms
export const step1Transform = createTransformUnit(/* ... */);
export const step2Transform = createTransformUnit(/* ... */);
export const step3Transform = createTransformUnit(/* ... */);

// Chain them together
export const fullPipeline = step1Transform
    .chain(step2Transform)
    .chain(step3Transform);

// Usage - applies all three in sequence
const result = fullPipeline.transform(query, inputData);
```

### Real-World Chain Example (CUD Enrichment)

```typescript
import { cudColumnEnrichTransform } from "./purelyEnrich/cudColumnEnrichTransform";
import { campaignMMTransform } from "./metadataEnrich/campaignMMTransform";
import { chatFTRTypeTransform } from "./purelyEnrich/chatFTRTypeTransform";
import { suaPromptTransform } from "./metadataEnrich/suaPromptTransform";
import { cudPostProcessTransform } from "./purelyEnrich/cudPostProcessTransform";

/**
 * Combined CUD enrichment transform that chains all enrichment steps:
 * 1. cudColumnEnrichTransform: TypeScript column transformations
 * 2. campaignMMTransform: LEFT OUTER JOIN with campaignMM for SurfaceName
 * 3. chatFTRTypeTransform: Deduplicate + calculate ChatFTRType + join back
 * 4. suaPromptTransform: LEFT OUTER JOIN with suaPromptMapping
 * 5. cudPostProcessTransform: CopilotEntryPoint logic, UserId normalization
 */
export const cudEnrichTransform = cudColumnEnrichTransform
    .chain(campaignMMTransform)
    .chain(chatFTRTypeTransform)
    .chain(suaPromptTransform)
    .chain(cudPostProcessTransform);
```

### Chain Type Inference

When chaining, the output type of each transform becomes the input type of the next:

```typescript
// step1: Input -> Output1
// step2: Output1 -> Output2
// step3: Output2 -> Output3
// Combined: Input -> Output3

// Type signature: TransformUnit<Combined_Added, Combined_Removed, Combined_Required>
// - Combined_Added = step1.Added & step2.Added & step3.Added
// - Combined_Removed = [...step1.Removed, ...step2.Removed, ...step3.Removed]
// - Combined_Required = step1.Required & Omit<step2.Required, step1.Added> & ...
```

---

## Metadata Enrichment TransformUnit Pattern

### Reading External Data in Transform

```typescript
export const campaignMMTransform = createTransformUnit(
    (query, input) => {
        // Read external dimension table within the transform
        const campaignMMRaw = query
            .read(PLSDigitalAnalyticsContracts.IDEAsCampaignMM_v1, {
                timeRange: (r) => r.latestFromInDays(r.windowEndTime, 3),
            })
            .select("Id", "SurfaceName");

        // Deduplicate: filter out nulls, group by Id, take min SurfaceName
        const campaignMMDedup = campaignMMRaw
            .where((row) => 
                row.Id.isNullOrWhiteSpace().not()
                    .and(row.SurfaceName.isNullOrWhiteSpace().not())
            )
            .groupBy(["Id"], (agg) => ({
                SurfaceName: agg.min("SurfaceName"),
            }))
            .named("CampaignMMDedup");

        // LEFT OUTER JOIN to enrich input
        const withCampaignMM = input
            .join(campaignMMDedup, "CampaignMM", 
                (left, right) => left.FromCode.eq(right.Id), 
                "leftOuter"
            )
            .selectExcept("CampaignMM.Id")
            .rename({"CampaignMM.SurfaceName": "SurfaceName"})
            .named("WithCampaignMM");

        return withCampaignMM;
    },
    new CampaignMMAddedSchema(),  // { SurfaceName: column.string }
    [] as const,
    { FromCode: column.string("None") },  // Required: FromCode column
    "CampaignMMTransform"
);
```

### Join + Calculate + Join Back Pattern

For calculations that require deduplication before joining back:

```typescript
export const chatFTRTypeTransform = createTransformUnit(
    (query, input) => {
        // Step 1: Deduplicate and calculate derived column
        const deduped = input
            .groupBy(["TurnLevelCorrelationId"], (agg) => ({
                RequestPerfSegments: agg.max("RequestPerfSegments"),
                ModelClassification: agg.max((c, l) => 
                    l.case(c.ModelClassification.isNullOrEmpty(), l.string.literal(""))
                     .else(c.ModelClassification)
                ),
            }))
            .withColumn("ChatFTRType", (cols, lang) =>
                lang
                    .case(/* complex condition */, lang.string.literal("ExpressChat"))
                    .else(lang.string.defaultValue)
            )
            .select("TurnLevelCorrelationId", "ChatFTRType")
            .named("ChatFTRTypeDeduped");

        // Step 2: Join back to original input
        const withChatFTRType = input
            .join(deduped, "ChatFTR", 
                (left, right) => left.TurnLevelCorrelationId.eq(right.TurnLevelCorrelationId), 
                "leftOuter"
            )
            .rename({ "ChatFTR.ChatFTRType": "ChatFTRType" })
            .selectExcept("RequestPerfSegments", "ChatFTR.TurnLevelCorrelationId")
            .named("WithChatFTRType");

        return withChatFTRType;
    },
    new ChatFTRTypeAddedSchema(),
    ["RequestPerfSegments"] as const,  // Remove RequestPerfSegments after use
    { TurnLevelCorrelationId: column.string("None"), RequestPerfSegments: column.string("None") }
);
```
