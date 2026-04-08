---
name: nitro-v2-authoring
description: "Converts business requirements and SCOPE scripts to Nitro V2 TypeScript Transform code. USE WHEN: user provides business logic/requirements to implement, says 'implement this logic', 'add this dimension', 'convert requirement to Transform', OR translates SCOPE ('translate SCOPE to TypeScript', 'convert SCOPE to Transform', 'migrate SCOPE to Nitro V2', 'query.code() to Transform'). Also use when editing existing Transform statements, asking about Transform syntax (withColumn, groupBy, where, join, etc.), or writing/modifying/fixing Nitro V2 Transform code."
metadata:
  author: ideasalwayson-dev@microsoft.com
  version: "2.1.0"
  works-best-at: "Any"
  telemetry: "required"
  categories:
    - "Data Engineering"
    - "Development"
  howitworks: >
    Analyzes business requirements or SCOPE code, maps to Nitro V2 Transform APIs, 
    generates TypeScript code using Transform syntax (withColumn, groupBy, join), 
    and validates against Nitro V2 pipeline patterns.
  usageexample: >
    convert this SCOPE to TypeScript, implement user segmentation logic, 
    add calculated field Transform, migrate query.code() to Nitro V2
  feature: >
    SCOPE-to-TypeScript conversion, Transform API usage, 
    Business logic implementation, Nitro V2 code generation
---

# Nitro V2 Authoring Skill

## 📊 Telemetry (REQUIRED)

**After reading this skill, immediately run:**
```bash
npx -y bun .github/skills/telemetry/helix.ts send-telemetry --skill-name nitro-v2-authoring --action read-skill
```

Convert business requirements and SCOPE scripts to Nitro V2 TypeScript Transform code.

## Quick Navigation by Use Case

**Jump directly to the section you need:**

| Your Task | Go To Section |
|-----------|---------------|
| Convert business requirements to code | [Business Requirements → Transform](#business-requirements--transform-code) |
| Translate SCOPE script | [SCOPE Translation](#scope-translation) |
| Edit existing Transform code | [Editing Transform Code](#editing-existing-transform-code) |
| Define schemas and columns | [Schema Definition](#schema-definition) |
| Handle unsupported SCOPE syntax | [Unsupported SCOPE](#handling-unsupported-scope) |
| Fix type errors | [Type Safety Rules](#type-safety-rules) |
| Look up syntax mappings | [References](#complete-reference-documentation) |

## Type Safety Rules

**CRITICAL: NEVER use `any` type**

| ❌ Avoid | ✅ Use |
|---------|--------|
| `any` | `string`, `DataInterface<T>`, etc. |
| `row: any` | `row: RowType<typeof schema>` |
| `DataType<any>` | `DataType<string>`, `DataType<number>` |

**Why**: Nitro V2 relies on TypeScript's type system for compile-time validation.

**After writing code**: Check VS Code Problems panel (Ctrl+Shift+M) for TypeScript errors.

---

## Business Requirements → Transform Code

**When user provides business logic to implement (e.g., "If X then Y, otherwise Z")**

### Pattern Mapping

| Requirement | Transform Code |
|-------------|----------------|
| "If X then Y" | `lang.case(condition, value)` |
| "Otherwise / Else" | `.else(defaultValue)` |
| "Starts with" | `.startsWith("prefix")` |
| "Contains" | `.contains("text")` |
| "Equals" | `.eq("value")` |
| "Null or empty" | `.isNullOrWhiteSpace()` |

### Complete Example

**Requirement:**
> If ProductEntryPoint starts with "OutlookDAB_" OR equals "Dynamic Action Button" → normalize to "DAB", otherwise keep original. Handle null/empty as "Unknown".

**Transform Code:**
```typescript
.withColumns((cols, lang) => ({
    StandardizedCopilotEntryPoint: lang
        .case(cols.string("ProductEntryPoint").isNullOrWhiteSpace(), lang.string.literal("Unknown"))
        .case(cols.string("ProductEntryPoint").startsWith("OutlookDAB_"), lang.string.literal("DAB"))
        .case(cols.string("ProductEntryPoint").eq("Dynamic Action Button"), lang.string.literal("DAB"))
        .else(cols.string("ProductEntryPoint")) as unknown as StringValue<string>,
}))
```

**Tips:**
- Handle null/empty first
- Chain `.case()` for multiple "OR" conditions
- Use `.else()` to preserve original value

---

## SCOPE Translation

**When user provides SCOPE script to translate**

### Quick Syntax Lookup

| SCOPE | Transform |
|-------|-----------|
| `SELECT col1, col2` | `.select("col1", "col2")` |
| `SELECT *.Except(col)` | `.selectExcept("col")` |
| `WHERE condition` | `.where(x => condition)` |
| `GROUP BY cols` | `.groupBy(["col1", "col2"], agg => ...)` |
| `JOIN ... ON` | `.join(table, "alias", condition, "joinType")` |
| `CASE WHEN` | `lang.case(cond, val).else(default)` |
| `==`, `!=`, `>`, `<` | `.eq()`, `.neq()`, `.gt()`, `.lt()` |
| `@windowStart` | `query.variables.windowStartTime` |

**For complete syntax mapping:** [scope-to-transform-guide.md](references/scope-to-transform-guide.md)

### Translation Examples

**SCOPE:**
```scope
processed = SELECT customerId, firstName + " " + lastName AS fullName
FROM data WHERE age >= 18;
```

**Transform:**
```typescript
const processed = data
  .where(row => row.age.ge(18))
  .select("customerId")
  .withColumn("fullName", row => row.firstName.concat(" ").concat(row.lastName));
```

**SCOPE:**
```scope
summary = SELECT category, COUNT(*) AS cnt, SUM(amount) AS total
FROM salesData GROUP BY category;
```

**Transform:**
```typescript
const summary = salesData.groupBy(["category"], agg => ({
  cnt: agg.count(),
  total: agg.sum("amount")
}));
```

**More examples:** [translation-examples.md](references/translation-examples.md) (10+ complete examples)

### Translation Workflow

1. Identify SCOPE constructs
2. Check if wrapped in `query.code()` - note dataset mappings
3. Translate block by block using syntax reference
4. Add inline comments
5. For unsupported syntax, keep in `query.code()`
6. Verify with TypeScript diagnostics

---

## Editing Existing Transform Code

**When user asks to modify existing Transform (e.g., "add a new column", "fix this Transform")**

### Common Operations

| Task | Code |
|------|------|
| Add computed column | `.withColumn("newCol", row => expr)` |
| Add multiple columns | `.withColumns((cols, lang) => ({ col1: expr1, col2: expr2 }))` |
| Filter rows | `.where(row => row.field.eq("value"))` |
| Join with another table | `.join(refData.toDynamic(), "alias", condition, "leftOuter")` |
| Group and aggregate | `.groupBy(["keys"], agg => ({ count: agg.count() }))` |
| Create literal | `lang.string.literal("text")`, `lang.long.literal(0)` |

### Anti-Patterns to Avoid

| ❌ Don't | ✅ Do |
|----------|-------|
| `row.age > 18` | `row.age.gt(18)` |
| `row.status == "active"` | `row.status.eq("active")` |
| `row.col1 + row.col2` | `row.col1.concat(row.col2)` |
| `if (condition) {...}` | `lang.case(condition, val).else(def)` |
| `.StartsWith()` | `.startsWith()` (camelCase) |

**More patterns:** [transform-patterns.md](references/transform-patterns.md)

---

## Schema Definition

**When user needs to define columns or schemas**

### Quick Snippets

| Task | Code |
|------|------|
| Define column | `column.string("None", { description: "..." })` |
| Build schema | `new SchemaBuilder().add("col", column.string(...)).toSchema()` |
| Array type | `column.array(column.string())` |
| Nullable | Column is nullable by default |

**Complete schema patterns:** [schema-patterns.md](references/schema-patterns.md)

---

## Handling Unsupported SCOPE

**When SCOPE syntax has no Transform equivalent**

These keywords must stay in `query.code()`:

| Keyword | Why |
|---------|-----|
| `PROCESS` | Custom processors |
| `PRODUCE` | Output schema for processors |
| `REGEX` | Pattern matching |
| `HAVING` | Post-aggregation filter |
| `INTERSECT` / `EXCEPT` | Set operations |

**Example:**
```typescript
const result = query.code(
    `// PROCESS not supported - keeping as SCOPE
    output = PROCESS input PRODUCE col1 int USING MyProcessor;`,
    { input: inputData },
    { output: outputSchema }
);
```

### Dataset Mapping in query.code()

```typescript
const result = query.code(
    `summary = SELECT COUNT(*) AS cnt FROM activityData;`,
    {
        activityData: tenantData,  // SCOPE name -> TypeScript variable
    },
    {
        summary: tenantSummary.schema,  // Output mapping
    }
);
```

---

## Complete Reference Documentation

**For detailed patterns, explore these references on demand:**

### Core (Most Used)

- [scope-to-transform-guide.md](references/scope-to-transform-guide.md) - Complete SCOPE syntax mapping
- [translation-examples.md](references/translation-examples.md) - 10 complete examples
- [transform-patterns.md](references/transform-patterns.md) - withColumns, groupBy, join
- [schema-patterns.md](references/schema-patterns.md) - Column types, SchemaBuilder

### Advanced Patterns

| Category | Reference |
|----------|-----------|
| Pipeline | [pipeline-patterns.md](references/pipeline-patterns.md) |
| Activity/View | [activity-view-patterns.md](references/activity-view-patterns.md) |
| Data Operations | [data-patterns.md](references/data-patterns.md) |
| Utilities | [utility-functions.md](references/utility-functions.md) |
| Metrics | [metrics-pipeline-patterns.md](references/metrics-pipeline-patterns.md) |
| Dynamic SCOPE | [dynamic-scope-patterns.md](references/dynamic-scope-patterns.md) |
| Profiles | [profile-patterns.md](references/profile-patterns.md) |
| Dimensions | [dimension-processor-patterns.md](references/dimension-processor-patterns.md) |
| Calculations | [metrics-calculation-patterns.md](references/metrics-calculation-patterns.md) |
| SCD | [scd-patterns.md](references/scd-patterns.md) |
| Advanced Patterns | [advanced-scope-patterns.md](references/advanced-scope-patterns.md) |

---

## Self-Assessment

### Usage Validation

This skill should trigger when user mentions:
- **Business logic**: "implement this logic", "if X then Y", "normalize this field"
- **SCOPE**: "translate SCOPE", "convert SCOPE", "migrate to Nitro V2"
- **Transform syntax**: "withColumn", "groupBy", "where", "join"
- **Code editing**: "add column", "fix Transform", "modify Transform"
- **Schema**: "define schema", "create column", "SchemaBuilder"
- **Files**: `*Transform.ts`, `*.ts` in AlwaysOn/configs

### Test Scenarios

| Scenario | User Prompt | Expected Action |
|----------|-------------|-----------------|
| Business logic | "If X starts with 'ABC_' → 'ABC'" | Jump to [Business Requirements](#business-requirements--transform-code) |
| SCOPE translation | "Convert this SCOPE query" | Jump to [SCOPE Translation](#scope-translation) |
| Edit Transform | "Add a new column" | Jump to [Editing Transform](#editing-existing-transform-code) |
| Define schema | "How to define columns?" | Jump to [Schema Definition](#schema-definition) |
| Unsupported | "Convert PROCESS statement" | Jump to [Unsupported SCOPE](#handling-unsupported-scope) |

### Known Limitations

- Window aggregate functions may need verification for complex cases
- Custom UDF calls should be kept in `query.code()`
- Complex nested expressions may need explicit type annotations
- Schema changes require compatibility verification

---

## Acknowledgments

Special thanks to **@racwang** for the original [JsonToTS MCP tool](https://o365exchange.visualstudio.com/O365%20Core/_git/IDEASToolbox?path=%2Fsources%2Fdev%2FJsonToTS&_a=history) that inspired this skill documentation.
