# Metrics Calculation Patterns

Patterns for percentile calculations, Week-over-Week comparisons, CSV-based metrics, scorecard aggregation, and availability calculations.

---

## Percentile Calculation Pattern

Calculate P75/P95 percentiles using ROW_NUMBER:

```typescript
const dimensions = ["OMSTenantId", "ProductKey", "AppPlatformKey"];

const percentileCode = `
// Step 1: Assign row numbers ordered by latency
LatencyRowNumber =
    SELECT
        *,
        ROW_NUMBER() OVER(PARTITION BY ${dimensions.join(", ")} ORDER BY LatencyInMs) AS RowNum
    FROM InputData
    WHERE LatencyInMs != null;

// Step 2: Count rows per dimension group
LatencyRowCount =
    SELECT
        ${dimensions.join(", ")},
        COUNT(*) AS RowCount
    FROM InputData
    WHERE LatencyInMs != null;

// Step 3: Calculate percentile row numbers
LatencyPercentile =
    SELECT
        ${dimensions.join(", ")},
        (long) Math.Ceiling(RowCount * 0.75) AS RowNum_P75,
        (long) Math.Ceiling(RowCount * 0.95) AS RowNum_P95
    FROM LatencyRowCount;

// Step 4: Get P75 values by joining on row number
LatencyP75 =
    SELECT
        ${dimensions.map(dim => `A.${dim}`).join(", ")},
        LatencyInMs AS LatencyP75
    FROM LatencyRowNumber AS A
    INNER JOIN LatencyPercentile AS B
    ON A.RowNum == B.RowNum_P75
    ${dimensions.map(dim => `AND A.${dim} == B.${dim}`).join("\n\t")};

// Step 5: Get P95 values
LatencyP95 =
    SELECT
        ${dimensions.map(dim => `A.${dim}`).join(", ")},
        LatencyInMs AS LatencyP95
    FROM LatencyRowNumber AS A
    INNER JOIN LatencyPercentile AS B
    ON A.RowNum == B.RowNum_P95
    ${dimensions.map(dim => `AND A.${dim} == B.${dim}`).join("\n\t")};

// Step 6: Join P75 and P95 together
LatencyPercentiles =
    SELECT
        ${dimensions.map(dim => `A.${dim}`).join(", ")},
        LatencyP75,
        LatencyP95
    FROM LatencyP75 AS A
    INNER JOIN LatencyP95 AS B
    ON ${dimensions.map(dim => `A.${dim} == B.${dim}`).join(" AND ")};

// Step 7: Convert to seconds and round
LatencyPercentiles =
    SELECT
        *.Except(LatencyP75, LatencyP95),
        (double?)Math.Round((double)LatencyP75 / 1000.0, 3) AS LatencyP75Seconds,
        (double?)Math.Round((double)LatencyP95 / 1000.0, 3) AS LatencyP95Seconds
    FROM LatencyPercentiles;
`;
```

---

## Multi-Period Comparison Pattern (WoW/Wo4W)

Read the same view at different time offsets for week-over-week comparisons:

```typescript
definition(query: ScopeActivityQuery): void {
    // Current period
    const currentData = query.read(this.inputView, {
        timeRange: (t) => t.from(t.windowStartTime).to(t.windowEndTime),
    });

    // Previous week (WoW)
    const previousWeekData = query.read(this.inputView, {
        timeRange: (t) => t.from(t.windowStartTime.addDays(-7)).to(t.windowEndTime.addDays(-7)),
    });

    // Previous month (Wo4W)
    const previousMonthData = query.read(this.inputView, {
        timeRange: (t) => t.from(t.windowStartTime.addDays(-28)).to(t.windowEndTime.addDays(-28)),
    });

    // Join in SCOPE to calculate WoW/Wo4W
    const result = query.code(businessLogic, {
        CurrentData: currentData,
        PreviousWeekData: previousWeekData,
        PreviousMonthData: previousMonthData,
    }, { Output: outputSchema });
}
```

### WoW/Wo4W Calculation in SCOPE

```scope
// Calculate retention ratio from previous week
OutputData =
    SELECT
        A.*.Except(WeeklyReturningUsers),
        (B.WAU != null && B.WAU > 0 
            ? (1.0 * A.WeeklyReturningUsers / B.WAU) 
            : 0.0
        ) ?? default(double) AS WeeklyRetentionRatio,
        B.WAU AS WAU_PreviousWeek,
        B.WeeklyRetentionRatio AS WeeklyRetentionRatio_PreviousWeek
    FROM CurrentData AS A
    LEFT OUTER JOIN PreviousWeekData AS B
        ON A.ExtensionId == B.ExtensionId
        AND A.ExtensionType == B.ExtensionType
        AND A.Area == B.Area;

// Calculate WoW change percentage
FinalOutput =
    SELECT
        *,
        (WAU_PreviousWeek == null 
            ? -99999.9999  // Sentinel for missing previous data
            : (WAU_PreviousWeek == 0 
                ? -9999.9999  // Sentinel for zero previous value
                : (WAU - WAU_PreviousWeek) / (double) WAU_PreviousWeek
            )
        ) AS WAU_WoW
    FROM OutputData;
```

### WoW/Wo4W Sentinel Values

| Sentinel | Meaning |
|----------|---------|
| `-99999.9999` | Previous period data is null (missing) |
| `-9999.9999` | Previous period value is zero (can't calculate %) |

---

## CsvMetricsCalculation Utility Pattern

Use the `CsvMetricsCalculation` utility class for CSV-based metrics:

```scope
USING Internal.IDEAs.DBScorecard.UsageProfile;

OutputData =
    SELECT
        Date,
        Application,
        // Weighted average from CSV string (e.g., "1,2,3,4,5,6,7")
        (string.IsNullOrEmpty(WeeklyUserActiveDays) 
            ? default(double) 
            : CsvMetricsCalculation.CalculateWeightedAvgDays(WeeklyUserActiveDays)
        ) AS WeeklyAverageActiveDays,
        // Median from CSV string
        (string.IsNullOrEmpty(WeeklyUserActiveDays) 
            ? default(double) 
            : CsvMetricsCalculation.CalculateMedianWithActiveDays(WeeklyUserActiveDays)
        ) AS WeeklyMedianActiveDays
    FROM InputData;
```

### CsvMetricsCalculation Methods

| Method | Description | Input |
|--------|-------------|-------|
| `CalculateWeightedAvgDays(csv)` | Weighted average of CSV values | CSV string like "10,20,30" |
| `CalculateMedianWithActiveDays(csv)` | Median of CSV values | CSV string like "10,20,30" |

**Requires Reference:**
```typescript
references: [{ 
    library: "Internal.IDEAs.DBScorecard.UsageProfile.dll", 
    namespaces: ["Internal.IDEAs.DBScorecard.UsageProfile.Processors"] 
}],
```

---

## Scorecard Aggregation Pattern

Create complex scorecard metrics with conditional SUM:

```scope
ScorecardOutput =
    SELECT 
        Date,
        Area,
        CustomerSegment,
        Audience,
        // Total WAU for specific segment
        (long) SUM(
            (ExtensionName == "AllUp" AND ExtensionType == "Agent AllUp" AND ParentAppType == "Non-System" AND MetaOSAppType == "AllUp") 
                ? WAU 
                : 0L
        ) AS CopilotAgents_Total_WAU,
        
        // WoW calculation with null handling
        (double) Math.Round(
            SUM(
                (ExtensionName == "AllUp" AND ExtensionType == "Agent AllUp" AND MetaOSAppType == "AllUp") 
                    ? (WAU_PreviousWeek == null 
                        ? -99999.9999 
                        : (WAU_PreviousWeek == 0 
                            ? -9999.9999 
                            : (WAU - WAU_PreviousWeek) / (double) WAU_PreviousWeek
                        )
                    ) 
                    : 0.0
            ), 
            4
        ) AS CopilotAgents_Total_WAU_WoW,
        
        // Retention ratio for specific segment
        (double) Math.Round(
            SUM(
                (ExtensionName == "Researcher" AND ExtensionType == "Declarative Copilot" AND MetaOSAppType == "1P") 
                    ? WeeklyRetentionRatio 
                    : 0.0
            ), 
            4
        ) AS MSFTCreated_Researcher_WRR,
        
        // Retention delta (current - previous)
        (double) Math.Round(
            SUM(
                (ExtensionName == "Researcher" AND WeeklyRetentionRatio_PreviousWeek != null) 
                    ? (WeeklyRetentionRatio - WeeklyRetentionRatio_PreviousWeek) 
                    : 0.0
            ), 
            4
        ) AS MSFTCreated_Researcher_WRR_WoW
    FROM ScorecardInput;
```

### Scorecard Aggregation Techniques

| Technique | Pattern | Purpose |
|-----------|---------|---------|
| Conditional SUM | `SUM((condition) ? value : 0L)` | Sum only matching rows |
| Math.Round | `Math.Round(value, 4)` | Round to 4 decimal places |
| Null check in delta | `(prev != null) ? (curr - prev) : 0.0` | Safe delta calculation |
| Sentinel values | `-99999.9999` for null, `-9999.9999` for zero | Indicate data quality issues |

---

## Server Availability Calculation Pattern

Calculate availability metrics with conditional counting:

```typescript
const availabilityCode = `
ServerAvailability =
    SELECT
        ${dimensions.join(", ")},
        (double) SUM(IF(AvailabilityState IN ("Pass", "Canceled"), 1, 0)) AS SuccessCount,
        (double) SUM(IF(AvailabilityState != null, 1, 0)) AS TotalCount
    FROM InputData;

ServerAvailability =
    SELECT
        ${dimensions.join(", ")},
        TotalCount > 0 
            ? (double?)(100.0 * SuccessCount / TotalCount) 
            : default(double?) AS AvailabilityPercent
    FROM ServerAvailability;
`;
```

### SCOPE Conditional Functions

| Function | Description | Example |
|----------|-------------|---------|
| `IF(cond, true_val, false_val)` | Inline conditional | `IF(Status == "Pass", 1, 0)` |
| `COUNTIF(condition)` | Count rows matching condition | `COUNTIF(HasErrors == true)` |
| `IN (values)` | Check membership | `Status IN ("Pass", "Canceled")` |
| `?? default(type)` | Null coalescing | `Value ?? default(double?)` |

---

## TrendType Row-to-Column Flattening Pattern

Convert row-based TrendType to column-based metrics:

```scope
// Flatten TrendType rows into columns
OutputData =
    SELECT
        Date,
        Application,
        Area,
        // Daily (RL1) metrics
        SUM(IF(TrendType == "RL1", DAU, 0L)) AS DAU,
        SUM(IF(TrendType == "RL1", MAU, 0L)) AS MAU,
        // Weekly (RL7) metrics
        SUM(IF(TrendType == "RL7", WAU, 0L)) AS WAU,
        SUM(IF(TrendType == "RL7", MAU, 0L)) AS WAU_MAU,
        // Monthly (RL28) metrics
        SUM(IF(TrendType == "RL28", MAU, 0L)) AS MAU28
    FROM InputData
    GROUP BY Date, Application, Area;
```

### TrendType Mapping

| TrendType | Description | Column Prefix |
|-----------|-------------|---------------|
| `RL1` | Daily (rolling 1 day) | `D*` or no prefix |
| `RL7` | Weekly (rolling 7 days) | `W*` |
| `RL28` | Monthly (rolling 28 days) | `M*` |

---

## COUNT DISTINCT with Conditional MAX Pattern

Count distinct users matching specific conditions:

```scope
OutputData =
    SELECT
        Date,
        Application,
        COUNT(DISTINCT UserId) AS TotalUsers,
        MAX(IF(IsActive, 1, 0)) AS HasActiveUser,
        SUM(IF(IsSeen, 1, 0)) AS SeenCount,
        COUNT(DISTINCT IF(IsClicked, UserId, null)) AS ClickedUsers
    FROM InputData
    GROUP BY Date, Application;
```
