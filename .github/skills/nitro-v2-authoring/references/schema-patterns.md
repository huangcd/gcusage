# Schema Patterns

Patterns for defining schemas, columns, and type definitions in Nitro V2.

---

## Creating Column Types

Use `column.*` from `@nitro/nitro` to define typed columns:

```typescript
import { column, Column, DataType } from "@nitro/nitro";

// Basic types
column.string("None", { description: "Description here" })
column.long("None", { description: "Long integer" })
column.int("None", { description: "Integer" })
column.double("None", { description: "Floating point" })
column.bool("None", { description: "Boolean" })
column.dateTime("None", { description: "DateTime" })
column.guid("None", { description: "GUID" })

// Nullable columns
column.string("None", { description: "Nullable string", nullable: true })
column.long("None", { description: "Nullable long", nullable: true })

// Privacy categories (GDPR tags)
column.string("OII", { description: "Tenant ID" })     // Organizational Identifiable Info
column.string("EUPI", { description: "User ID" })      // End User Pseudonymous Identifier
column.string("None", { description: "Non-personal" }) // No privacy concern
```

## Full Type Reference

| SCOPE Type | column.* Method |
|------------|-----------------|
| `string` | `column.string()` |
| `long` | `column.long()` |
| `int` | `column.int()` |
| `double` | `column.double()` |
| `bool` | `column.bool()` |
| `DateTime` | `column.dateTime()` |
| `Guid` | `column.guid()` |
| `decimal` | `column.decimal()` |
| `float` | `column.float()` |
| `short` | `column.short()` |
| `char` | `column.char()` |
| `byte` | `column.byte()` |
| `ulong` | `column.ulong()` |
| `uint` | `column.uint()` |
| `ushort` | `column.ushort()` |
| `sbyte` | `column.sbyte()` |

## Array Types

```typescript
import { column, StringType, DateTimeType } from "@nitro/nitro";

// Array of strings
column.array(new StringType(false), "None", {
  description: "List of strings",
  nullable: false,
})

// Array of DateTimes
column.array(new DateTimeType(false), "None", {
  description: "List of dates",
  nullable: false,
})
```

---

## SchemaBuilder Pattern

Use `SchemaBuilder` for fluent schema construction:

```typescript
import { SchemaBuilder, column } from "@nitro/nitro";

const schema = new SchemaBuilder()
  .add("OMSTenantId", column.string("OII", { description: "Tenant ID" }))
  .add("UserId", column.string("EUPI", { description: "User ID" }))
  .add("EventCount", column.long("None", { description: "Event count" }))
  .add("Timestamp", column.dateTime("None", { description: "Event time" }))
  .toSchema();
```

### Chained Builder Pattern

```typescript
class MySchemaBuilder extends SchemaBuilder {
  constructor(param: MyParameter) {
    super();
    this.param = param;
  }

  addCommonColumns(): this {
    this.add("OMSTenantId", column.string("OII", { description: "Tenant" }));
    this.add("UserId", column.string("EUPI", { description: "User" }));
    return this;
  }

  addMeasures(): this {
    for (const measure of this.param.getMeasures()) {
      this.add(measure.name, createColumn(measure.type));
    }
    return this;
  }
}

// Usage
const schema = new MySchemaBuilder(param)
  .addCommonColumns()
  .addMeasures()
  .toSchema();
```

---

## Dynamic createColumn Helper

Common pattern in PipelineBuilders:

```typescript
function createColumn(
  type: string, 
  description?: string
): Column<DataType<unknown>> {
  const nullable = type.endsWith("?");
  const cleanedType = type.replace("?", "");
  
  switch (cleanedType) {
    case "string": return column.string("None", { description, nullable });
    case "long":   return column.long("None", { description, nullable });
    case "int":    return column.int("None", { description, nullable });
    case "double": return column.double("None", { description, nullable });
    case "bool":   return column.bool("None", { description, nullable });
    case "DateTime": return column.dateTime("None", { description, nullable });
    default: throw new Error(`Unsupported type: ${type}`);
  }
}
```

---

## Schema Extension Pattern

Extend existing schemas to add additional columns:

```typescript
import { Schema, column } from "@nitro/nitro";

// Base schema defined elsewhere
class BaseSchema extends Schema {
    Date = column.dateTime("None", { description: "Date" });
    OMSTenantId = column.string("OII", { description: "Tenant ID" });
    ProductKey = column.long("None", { description: "Product Key" });
}

// Extended schema with additional columns
class ExtendedSchema extends BaseSchema {
    AllUpLongKey = column.long("None", { description: "AllUp dimension key" });
    AdditionalColumn = column.string("None", { description: "Extra column" });
}
```

### Benefits

- **Reusability**: Base schema can be shared across multiple activities/views
- **Type Safety**: TypeScript ensures extended columns are properly typed
- **Maintainability**: Changes to base schema automatically propagate

---

## MetricsSchemaBuilder Pattern

Build schemas with category tracking for metrics pipelines:

```typescript
import { columnCategory, MetricsSchemaBuilder } from "../TemplateBuilder/Context/MetricsPipelineSchema";

private buildAggregationSchema(metricTypeByColumnName: Map<string, Measure>): MetricsSchemaBuilder {
    const schemaBuilder = new MetricsSchemaBuilder();

    // Add entity ID columns
    schemaBuilder.addWithCategory("OMSTenantId", column.string("OII"), columnCategory.EntityId);

    // Add dimension columns
    for (const dim of this.context.getDimensionList()) {
        schemaBuilder.addWithCategory(dim.keyColumn.name, createColumn(dim.keyColumn.dataType), columnCategory.Dimension);
    }

    // Add metric columns
    for (const [name, metric] of metricTypeByColumnName) {
        schemaBuilder.addWithCategory(name, createColumn(metric.columnDataType), columnCategory.Metric);
    }

    return schemaBuilder;
}
```

### Column Categories

| Category | Purpose | Examples |
|----------|---------|----------|
| `columnCategory.EntityId` | Entity identifiers | `OMSTenantId`, `UserId` |
| `columnCategory.Dimension` | Dimension keys | `ProductKey`, `TrendTypeKey` |
| `columnCategory.Metric` | Metric values | `ActiveUserCount`, `NewUserCount` |

---

## ColumnsTransform Class Pattern

For building column transformations incrementally:

```typescript
class ColumnsTransform {
    private columns: Record<string, unknown> = {};
    
    addCol(name: string, expr: unknown): this {
        this.columns[name] = expr;
        return this;
    }
    
    addDims(dims: DimensionConfig[]): this {
        for (const dim of dims) {
            this.columns[dim.keyColumn.name] = /* dimension expression */;
        }
        return this;
    }
    
    build(): Record<string, unknown> {
        return this.columns;
    }
}

// Usage
const transform = new ColumnsTransform()
    .addCol("Status", lang.string.literal("Active"))
    .addDims(dimensions)
    .build();

data.withColumns((cols, lang) => transform);
```
