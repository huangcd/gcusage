# Utility Functions

Common utility functions for Nitro V2 data transformations.

**Import**: `@labs/alwayson/lib/src/PipelineBuilders/Common/functions`

---

## addCodeBlock() Pattern

Wraps SCOPE code while preserving input/output schema:

```typescript
import { addCodeBlock } from "@labs/alwayson/lib/src/PipelineBuilders/Common/functions";

// Use when you need to inject SCOPE code into a transform chain
const result = addCodeBlock(
    query,           // ScopeViewQuery or ScopeActivityQuery
    inputData,       // DynamicTransform input
    `
    output = SELECT *,
             CASE WHEN Status == "Active" THEN 1 ELSE 0 END AS IsActive
    FROM input;
    `
);
```

**Use cases:**
- Complex SCOPE logic not yet translated to Transform
- Custom aggregations requiring SCOPE syntax
- Temporary bridge during migration

---

## toUpperInvariant() Pattern

Apply case-insensitive uppercasing with null handling:

```typescript
import { toUpperInvariant } from "@labs/alwayson/lib/src/PipelineBuilders/Common/functions";

// Basic usage - uppercase with null safety
data.withColumns((cols, lang) => ({
    NormalizedValue: toUpperInvariant(cols.string("ProductName"), lang)
}))

// With trim option
data.withColumns((cols, lang) => ({
    NormalizedValue: toUpperInvariant(cols.string("ProductName"), lang, true) // trim=true
}))

// With custom null replacement
data.withColumns((cols, lang) => ({
    NormalizedValue: toUpperInvariant(
        cols.string("ProductName"), 
        lang, 
        false,                           // trim=false
        lang.string.literal("UNKNOWN")   // replace null with "UNKNOWN"
    )
}))
```

**Parameters:**
| Param | Type | Description |
|-------|------|-------------|
| `value` | `StringValue<string>` | The string column to uppercase |
| `lang` | `LangType` | The language context |
| `trim` | `boolean` (default: false) | Whether to trim whitespace |
| `replaceNullWith` | `StringValue<string>` | Value to use for nulls |

**Equivalent C#:**
```csharp
stringValue?.ToUpperInvariant()
```

---

## toLowerInvariant() Pattern

Apply case-insensitive lowercasing with null handling:

```typescript
import { toLowerInvariant } from "@labs/alwayson/lib/src/PipelineBuilders/Common/functions";

// Basic usage
data.withColumns((cols, lang) => ({
    NormalizedEmail: toLowerInvariant(cols.string("Email"), lang, true) // trim + lowercase
}))
```

Same parameters as `toUpperInvariant()`.

---

## unionAllByName() Pattern

> **⚠️ DEPRECATED**: Use Nitro's native `unionByName` method instead.
> Example: `left.unionByName(right, "all")`

Union datasets with matching column names, filling missing columns with defaults:

```typescript
import { unionAllByName } from "@labs/alwayson/lib/src/PipelineBuilders/Common/functions";

// Union two datasets by column name
const combined = unionAllByName(
    dataset1.toDynamic(),
    dataset2.toDynamic()
);
```

**Key behavior:**
- Matches columns by name (not position)
- Fills missing columns with default values (null, 0, empty string)
- Handles schema differences gracefully

### Chained unionAllByName

When unioning multiple datasets:

```typescript
// Start with first two datasets
var result = unionAllByName(data1.toDynamic(), data2.toDynamic());

// Chain additional datasets
result = unionAllByName(result.toDynamic(), data3.toDynamic());
result = unionAllByName(result.toDynamic(), data4.toDynamic());
```

**Note:** Always call `.toDynamic()` on both parameters.

---

## truncateDateTimeToSecond() Pattern

Drop sub-second precision from DateTime values:

```typescript
import { truncateDateTimeToSecond } from "@labs/alwayson/lib/src/PipelineBuilders/Common/functions";

data.withColumns((cols, lang) => ({
    // Truncate to second precision
    EventTimeSeconds: truncateDateTimeToSecond(cols.dateTime("EventTime"))
}))
```

**Equivalent C#:**
```csharp
DateTime.Parse(dateTime.ToString("yyyy-MM-ddTHH:mm:ssZ"))
```

**Use cases:**
- Comparing timestamps at second granularity
- Reducing storage by removing unnecessary precision
- Matching external systems that only support second precision

---

## createDefaultValue() Pattern

Create type-appropriate default values:

```typescript
import { createDefaultValue } from "@labs/alwayson/lib/src/PipelineBuilders";

// Used internally by unionAllByName
const defaultValue = createDefaultValue(columnType, lang);
```

| Type | Default Value |
|------|---------------|
| `string` | `""` (empty string) |
| `long` | `0` |
| `int` | `0` |
| `double` | `0.0` |
| `bool` | `false` |
| `DateTime` | Default DateTime |

---

## padAndUnion() Pattern

Union multiple branches with automatic column padding:

```typescript
import { padAndUnion } from "@labs/alwayson/lib/src/PipelineBuilders/Common/utils";

const result = padAndUnion({
    branches: [branch1, branch2, branch3],
    targetColumns: ["Col1", "Col2", "Col3", "Col4"]
});
```

**Benefits:**
- Automatically adds missing columns to each branch
- Ensures all branches have consistent schemas before union
- Cleaner than manual column padding
