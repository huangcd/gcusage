# SCOPE to Transform Translation Guide

Essential syntax mappings for translating SCOPE to Transform TypeScript. Focus on non-obvious mappings and Transform-specific patterns.

## Transform Naming and Method Conventions

| SCOPE Operation | SCOPE Syntax | Transform Syntax | Notes |
|----------------|-------------|-----------------|-------|
| Transform naming | N/A | `.named("transformName")` | Sets the name of the transform in generated SCOPE |
| String methods | `col1.StartsWith("test")` | `x.col1.startsWith("test")` | Transform uses camelCase, generates PascalCase in SCOPE |
| Method chaining | Multiple operations | `transform.select("col1").where(x => x.col1.eq("test")).named("result")` | Chain operations fluently |
| Parameter naming | N/A | `x => x.columnName` or `row => row.columnName` | Use consistent parameter naming, typically `x` or `row` |

## Projection and Selection Translation

| SCOPE Operation | SCOPE Syntax | Transform Syntax | Notes |
|----------------|-------------|-----------------|-------|
| Select columns | `SELECT col1, col2 FROM data;` | `data.select("col1", "col2")` | Multiple string arguments |
| Select all | `SELECT * FROM data;` | `data.select()` or not needed | Operations cascade by default, or use empty select |
| Exclude columns | `SELECT *.Except(col1, col2) FROM data;` | `data.selectExcept("col1", "col2")` | Multiple string arguments for exclusions |
| Exclude if exists | `SELECT *.ExceptIfExists(col1, col2) FROM data;` | `data.selectExcept("col1", "col2")` | Transform doesn't distinguish, always permissive |
| Rename columns | `SELECT *.Rename(oldName AS newName) FROM data;` | `data.rename("oldName", "newName")` or `.rename({ oldName: "newName" })` | Two options available |
| Rename if exists | `SELECT *.RenameIfExists(oldName AS newName) FROM data;` | `data.rename("oldName", "newName")` | Transform doesn't distinguish, always permissive |
| Replace columns | `SELECT *.Replace(expr AS colName) FROM data;` | `data.withColumn("colName", x => expr)` | Use withColumn to replace existing columns |
| Replace or add | `SELECT *.ReplaceOrAdd(expr AS colName) FROM data;` | `data.withColumn("colName", x => expr)` | withColumn always replaces or adds |
| Intersect columns | `SELECT *.Intersect(col1, col2) FROM data;` | `data.select("col1", "col2")` | Use select to include only specified columns |
| Add computed column | `SELECT *, age >= 18 AS isAdult FROM data;` | `data.withColumn("isAdult", x => x.age.ge(18))` or `.withColumn("isAdult", (x, lang) => x.age.ge(18))` | Use withColumn for single columns |
| Multiple computed columns | Multiple computed expressions | `.withColumns(x => ({ col1: expr1, col2: expr2 }))` or `.withColumns((x, lang) => ({ col1: expr2, col2: expr2 }))` | Use withColumns for multiple columns |

## Filtering and Conditional Logic Translation

| SCOPE Operation | SCOPE Syntax | Transform Syntax | Notes |
|----------------|-------------|-----------------|-------|
| WHERE filter | `WHERE age >= 18 AND status == "active"` | `.where(x => x.age.ge(18).and(x.status.eq("active")))` | Use method syntax for conditions |
| Ternary operator | `condition ? trueValue : falseValue` | `lang.case(condition, trueValue).else(falseValue)` | Use case().else() pattern |
| IF operator | `IF(condition, trueValue, falseValue)` | `lang.case(condition, trueValue).else(falseValue)` | Same as ternary operator |
| CASE simple | `CASE expr WHEN val1 THEN result1 ELSE defaultResult END` | `lang.case(expr.eq(val1), result1).else(defaultResult)` | Convert to condition-based case |
| CASE searched | `CASE WHEN condition1 THEN result1 ELSE defaultResult END` | `lang.case(condition1, result1).else(defaultResult)` | Direct translation to case().else() |
| COALESCE | `COALESCE(col1, col2, defaultValue)` | `x.col1.coalesce(x.col2).coalesce(defaultValue)` | Chain coalesce operations |
| Logical AND | `condition1 && condition2` or `condition1 AND condition2` | `condition1.and(condition2)` | Method chaining |
| Logical OR | `condition1 \|\| condition2` or `condition1 OR condition2` | `condition1.or(condition2)` | Method chaining |
| Logical NOT | `!condition` or `NOT condition` | `condition.not()` | Method syntax |

## Aggregation and Grouping

| SCOPE Operation | SCOPE Syntax | Transform Syntax | Notes |
|----------------|-------------|-----------------|-------|
| Simple count | `COUNT(*)` | `agg.count()` or `agg.count("col1")` | Row/column count |
| Sum | `SUM(sales)` | `agg.sum("sales")` | Column name as string |
| Average | `AVG(sales)` | `agg.avg("sales")` | Column name as string |
| Min/Max | `MIN(sales)`, `MAX(sales)` | `agg.min("sales")`, `agg.max("sales")` | Column name as string |
| Count distinct | `COUNT(DISTINCT col1)` | `agg.countDistinct("col1")` | Column name as string |
| Standard deviation | `STDDEV(sales)` | `agg.stddev("sales")` | Column name as string |
| Percentile | `PERCENTILE(sales, 50)` | `agg.percentile("sales", 0.5)` | SCOPE: 0-100, Transform: 0-1 |
| Group by simple | `GROUP BY dept;` | `.groupBy("dept")` | Single column |
| Group by multiple | `GROUP BY dept, region;` | `.groupBy("dept", "region")` | Multiple columns |
| Group by + aggregates | `SELECT dept, SUM(sales) AS total FROM data GROUP BY dept;` | `data.groupBy("dept", agg => ({ total: agg.sum("sales") }))` | With aggregation |
| Aggregates only | `SELECT SUM(sales) AS total FROM data;` | `data.groupBy(agg => ({ total: agg.sum("sales") }))` | No grouping |
| Group by array + agg | Multiple columns with aggregates | `data.groupBy(["dept", "region"], agg => ({ total: agg.sum("sales") }))` | Array syntax |
| Distinct | `SELECT DISTINCT col1 FROM data;` | `data.select("col1").distinct()` | Remove duplicates |

## Window Functions and Analytics

| SCOPE Operation | SCOPE Syntax | Transform Syntax | Notes |
|----------------|-------------|-----------------|-------|
| Row number | `ROW_NUMBER() OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.row_number().over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter in withColumn/withColumns |
| Rank | `RANK() OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.rank().over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter |
| Dense rank | `DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.dense_rank().over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter |
| Average rank | `AVERAGE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.average_rank().over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter |
| Max rank | `MAX_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.max_rank().over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter |
| Percent rank | `PERCENT_RANK() OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.percent_rank().over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter |
| Cumulative distribution | `CUME_DIST() OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.cume_dist().over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter |
| Lag | `LAG(salary, 1, 0) OVER (PARTITION BY dept ORDER BY date)` | `lang.lag("salary", 1, 0).over({ partitionBy: ["dept"], orderBy: ["date"] })` | Available via lang parameter |
| Lead | `LEAD(salary, 1, 0) OVER (PARTITION BY dept ORDER BY date)` | `lang.lead("salary", 1, 0).over({ partitionBy: ["dept"], orderBy: ["date"] })` | Available via lang parameter |
| Ntile | `NTILE(4) OVER (PARTITION BY dept ORDER BY salary DESC)` | `lang.ntile(4).over({ partitionBy: ["dept"], orderBy: ["salary"] })` | Available via lang parameter |
| Window aggregates | `SUM(sales) OVER (PARTITION BY dept)` | Window aggregates available | Test cases show basic window support |
| Window with order only | `ROW_NUMBER() OVER (ORDER BY salary DESC)` | `lang.row_number().over({ orderBy: ["salary"] })` | partitionBy is optional |
| Window without partition/order | `COUNT(*) OVER ()` | `lang.count().over({})` | Empty window specification |

## Joins and Set Operations

| SCOPE Operation | SCOPE Syntax | Transform Syntax |
|----------------|-------------|-----------------|
| Join types | `FROM a [JOIN_TYPE] b ON a.id == b.id` | `.join(tableB, "alias", (l, r) => l.id.eq(r.id), "joinType")` |
| Inner join | `FROM a JOIN b ON condition` | `.join(tableB, "alias", condition)` |
| Outer joins | `FROM a LEFT/RIGHT/FULL OUTER JOIN b` | Use `"leftOuter"`, `"rightOuter"`, `"fullOuter"` |
| Semi joins | `FROM a LEFT/RIGHT SEMI JOIN b` | Use `"leftSemi"`, `"rightSemi"` |
| Anti joins | `FROM a LEFT/RIGHT ANTI JOIN b` | Use `"leftAntisemi"`, `"rightAntisemi"` |
| Union all | `SELECT * FROM a UNION ALL SELECT * FROM b;` | `.union(tableB, "all")` |
| Union distinct | `SELECT * FROM a UNION SELECT * FROM b;` | `.union(tableB)` or `.union(tableB, "distinct")` |

## Variables and Parameters

| SCOPE Operation | SCOPE Syntax | Transform Syntax | Notes |
|----------------|-------------|-----------------|-------|
| Script variables | `@variable` | `query.variables.variable` | Script variables accessed through query.variables |
| Window start time | `@windowStart` | `query.variables.windowStartTime` | Window times accessed through query.variables |
| Window end time | `@windowEnd` | `query.variables.windowEndTime` | Window times accessed through query.variables |
| Variable assignment | `@myVar = value;` | `const myVar = value;` | Use TypeScript variable declaration |
| Variable reference | `@myVar` | `query.variables.myVar` | Access through query.variables object |
| Global variables | `@@GLOBAL_VAR` | `query.variables.globalVar` | Global variables also through query.variables |

## Literal Values and Constants

| SCOPE Syntax | Transform Syntax |
|-------------|-----------------|
| `"text"` | `lang.string.literal("text")` |
| `'c'` | `lang.char.literal('c')` |
| `42` | `lang.int.literal(42)` |
| `42L` | `lang.long.literal(42)` |
| `3.14f` | `lang.float.literal(3.14)` |
| `3.14` | `lang.double.literal(3.14)` |
| `3.14m` | `lang.decimal.literal(3.14)` |
| `true`, `false` | `lang.true`, `lang.false` |
| `NULL` | `null` |
| `{12345678-1234-5678-9ABC-123456789ABC}` | `lang.guid.literal("12345678-1234-5678-9ABC-123456789ABC")` |
| `DateTime("2023-01-01")` | `lang.dateTime.literal("2023-01-01")` |
| `TimeSpan("1.00:00:00")` | `lang.duration.literal("1.00:00:00")` |
| `default(int)` | `lang.int.defaultValue` |
| `default(ScopeMap<string, string>)` | `lang.map().defaultValue` |
| Object literal | `lang.object.literal("Type", { property1: value1, property2: value2 })` |
| Map literal | `lang.map.literal({ key1: value1, key2: value2 })` |

## lang Utility Syntax Reference

| Type | Syntax Example(s) | Description/Notes |
|------|-------------------|-------------------|
| lang.bool | `lang.true`, `lang.false`, `lang.bool.literal(v)`, `lang.bool.defaultValue` | Boolean values/literals/default |
| lang.string | `lang.string.literal("abc")`, `lang.string.empty`, `lang.string.defaultValue` | String literal/empty/default |
| lang.char | `lang.char.literal(",")`, `lang.char.defaultValue` | Char literal/default |
| lang.int/float/decimal | `lang.int.literal(42)`, `lang.int.minValue`, `lang.int.maxValue`, `lang.int.defaultValue` | Numeric literal/min/max/default |
| lang.dateTime | `lang.dateTime.literal(...)`, `lang.dateTime.utcNow`, `lang.dateTime.minValue`, `lang.dateTime.maxValue` | DateTime literal/now/min/max/default |
| lang.binary | `lang.binary.defaultValue` | Default binary |
| lang.guid | `lang.guid.literal("...")`, `lang.guid.defaultValue` | GUID literal/default |
| lang.object | `lang.object.literal("Type", {...})`, `lang.object.defaultValue("Type")` | Object literal/default |
| lang.logic | `lang.and(a, b)`, `lang.or(a, b)` | Logical AND/OR |
| lang.case | `lang.case(cond, v).case(...).else(v)` | Conditional expression |
| lang.map | `lang.map.literal({...})`, `lang.map.(dataType).defaultValue` | Map literal/empty/default |

## ValueType Functions Reference

**Common (All Types):** eq, neq, cast, coalesce

**Comparison (Most Types):** gt, ge, lt, le

**NumberValue:** add, sub, mul, div, rem, neg, abs, floor, ceil, round, pow, sqrt, log, log10, exp, xor, band, bor

**DateTimeValue:** date, year, month, day, hour, minute, second, millisecond, add, subtract, subtractDate, addYears, subtractYears, addMonths, subtractMonths, subtractMonthsForEquivalentEndDate, addDays, subtractDays, addHours, subtractHours, addWeeks, subtractWeeks, addMinutes, subtractMinutes, addSeconds, subtractSeconds, addMilliseconds, subtractMilliseconds, daysInMonth, dayOfWeek, startOfWeek, startOfMonth, endOfWeek, endOfMonth, isoformat

**DurationValue:** days, hours, minutes, seconds, milliseconds, ticks, totalDays, totalHours, totalMinutes, totalSeconds, totalMilliseconds, add, subtract

**StringValue:** length, startsWith, endsWith, contains, find, substring, lower, upper, replace, strip, lstrip, rstrip, split, concat, isNullOrEmpty, isNullOrWhiteSpace

**ArrayValue:** length, getItem, contains, sort, reverse, intersect, except, union

**MapValue:** length, keys, values, getItem, containsKey, containsValue

**BooleanValue:** not, or, and

**CharValue, GuidValue, ObjectValue, BinaryValue:** Support common ops above

## Handle Unsupported SCOPE syntax

| SCOPE Keyword | Description | Example |
|---------------|-------------|---------|
| `PROCESS` | Applies custom processors to transform rowsets | `PROCESS data PRODUCE col1, col2 USING MyProcessor` |
| `PRODUCE` | Defines output schema for processors/combiners | `PRODUCE col1 int, col2 string` |
| `COMBINE` | Combines two rowsets using custom combiners | `COMBINE left WITH right ON condition USING MyCombiner` |
| `REGEX` | Regular expression pattern matching | `WHERE REGEX(@"\bpizza.*\b").IsMatch(Query)` |
| `HAVING` | Filters output after aggregation/grouping | `SELECT COUNT(*) FROM data GROUP BY dept HAVING COUNT(*) > 5` |
| `OUTER UNION BY NAME` | Combines datasets with different schemas based on column names | `SELECT * FROM a OUTER UNION BY NAME ON (col1, col2) SELECT * FROM b;` |
| `UNION ALL WITH DISJOINT` | Combines datasets ensuring no duplicate values in specified columns | `SELECT * FROM a UNION ALL WITH DISJOINT(col1) SELECT * FROM b;` |
| `INTERSECT` | Returns rows that appear in both datasets | `SELECT * FROM a INTERSECT SELECT * FROM b;` |
| `EXCEPT` | Returns rows from first dataset that don't appear in second dataset | `SELECT * FROM a EXCEPT SELECT * FROM b;` |
| `[PARTITION=...]` | Partitioning annotations for data distribution | `[PARTITION=(PARTITIONFUNCTION=ROUNDROBIN, PARTITIONCOUNT=1000)]` |

**Note:** For unsupported syntax, please keep the original SCOPE code and put it into `query.code()`

## Dataset Name Mapping

When the SCOPE script is provided within a query.code() function, pay attention to the input and output mappings:
- The second parameter maps SCOPE dataset names to TypeScript variables (inputs)
- The third parameter maps SCOPE output names to TypeScript schema variables (outputs)

Example:
```typescript
var result = query.code(
    `summary =
    SELECT
        COUNT(DISTINCT OMSTenantId) AS distinctTenantCount,
        SUM(resourceUsage) AS totalUsage
    FROM activityData;`,
    {
        activityData: tenantData,  // SCOPE 'activityData' maps to TypeScript 'tenantData'
    },
    {
        summary: tenantSummary.schema,  // SCOPE 'summary' maps to TypeScript 'tenantSummary.schema'
    }
);
```

In this case:
- Replace references to 'activityData' in the SCOPE script with 'tenantData' in the Transform statement
- The output should be assigned to match the expected output mapping (summary -> tenantSummary.schema)
