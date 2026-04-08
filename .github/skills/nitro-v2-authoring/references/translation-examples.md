# SCOPE to Nitro Transform Statement Examples

Complete examples of translating SCOPE scripts to TypeScript Transform statements.

---

## Example 1: Data Filtering and Transformation

### SCOPE Script
```typescript
// Read the data from the source
var inputData = query.read(customers.dataset);

var result = query.code(
    `// Filter and transform customer data with computed columns
    processed =
    SELECT
        customerId,
        firstName,
        lastName,
        email,
        accountType,
        age,
        purchaseAmount,
        firstName + " " + lastName AS fullName,
        email.Substring(0, email.IndexOf("@")) AS username,
        purchaseAmount > 1000 AS highValue,
        CASE
            WHEN accountType == "premium" THEN true
            ELSE false
        END AS isPremium
    FROM data
    WHERE age >= 18 AND registrationDate >= DateTime.Parse("2023-01-01") AND isActive == true;

    // Clean up final output by renaming and excluding temporary fields
    result =
    SELECT
        *.Except(firstName, lastName),
        fullName AS displayName,
        username AS loginId
    FROM processed;`,
    {
        data: inputData,
    },
    {
        result: filteredCustomers.schema,
    }
);

query.write(result.result, filteredCustomers);
```

### Transform Statement
```typescript
// Read data from source
const inputData = query.read(customers.dataset);

// Filter rows and select specific columns with multiple computed columns
const processed = inputData
  .where(row => row.age.ge(18)
    .and(row.registrationDate.ge(lang.dateTime.literal("2023-01-01")))
    .and(row.isActive.eq(true)))
  .select("customerId", "firstName", "lastName", "email", "accountType", "age", "purchaseAmount")
  .withColumns((row, lang) => ({
    fullName: row.firstName.concat(" ").concat(row.lastName),
    username: row.email.substring(0, row.email.find("@")),
    highValue: row.purchaseAmount.gt(1000),
    isPremium: lang.case(row.accountType.eq("premium"), lang.true).else(lang.false)
  }));

// Clean up final output by renaming and excluding temporary fields
const result = processed
  .selectExcept("firstName", "lastName")
  .rename("fullName", "displayName")
  .rename("username", "loginId");

// Write results to output
query.write(result, filteredCustomers);
```

---

## Example 2: Grouping and Aggregation

### SCOPE Script
```typescript
// Read the sales data
var salesData = query.read(sales.dataset);

var result = query.code(
    `summary =
    SELECT
        category,
        region,
        COUNT(*) AS salesCount,
        SUM(amount) AS totalSales,
        AVG(amount) AS averageSale
    FROM salesData
    GROUP BY category, region;`,
    {
        salesData: salesData,
    },
    {
        summary: salesSummary.schema,
    }
);

query.write(result.summary, salesSummary);
```

### Transform Statement
```typescript
// Read sales data from source
const salesData = query.read(sales.dataset);

// Group by category and region with aggregations
// The select is implicit in the groupBy columns and aggregations
const summary = salesData.groupBy(["category", "region"], agg => ({
  salesCount: agg.count(),
  totalSales: agg.sum("amount"),
  averageSale: agg.avg("amount")
}));

// Write summarized results
query.write(summary, salesSummary);
```

---

## Example 3: Joins and Filtering

### SCOPE Script
```typescript
// Read customers and orders data
var customersData = query.read(customers.dataset);
var ordersData = query.read(orders.dataset);

var result = query.code(
    `joined =
    SELECT
        c.customerId,
        c.name,
        c.city,
        o.orderId,
        o.orderDate,
        o.amount
    FROM customersTable AS c
    INNER JOIN ordersTable AS o
    ON c.customerId == o.customerId;

    filteredResult =
    SELECT * FROM joined
    WHERE o.amount > 500 AND c.city == "Seattle";`,
    {
        customersTable: customersData,
        ordersTable: ordersData,
    },
    {
        filteredResult: largeSeattleOrders.schema,
    }
);

query.write(result.filteredResult, largeSeattleOrders);
```

### Transform Statement
```typescript
// Read customers and orders data
const customers = query.read(customers.dataset);
const orders = query.read(orders.dataset);

// Join customers with orders on customerId
const joined = customers.join(
  orders,
  "orders", // name for the right side columns
  (left, right) => left.customerId.eq(right.customerId),
  "inner" // join type
)
.select("customerId", "name", "city", "orderId", "orderDate", "amount");

// Filter for orders > 500 from Seattle
const result = joined.where(row =>
  row.amount.gt(500).and(row.city.eq("Seattle"))
);

// Write filtered joined data to output
query.write(result, largeSeattleOrders);
```

---

## Example 4: Complex Aggregation with Distinct Count

### SCOPE Script
```typescript
// Read tenant activity data
var tenantData = query.read(tenantActivity.dataset);

var result = query.code(
    `summary =
    SELECT
        COUNT(DISTINCT OMSTenantId) AS distinctTenantCount,
        SUM(resourceUsage) AS totalUsage
    FROM activityData;`,
    {
        activityData: tenantData,
    },
    {
        summary: tenantSummary.schema,
    }
);

query.write(result.summary, tenantSummary);
```

### Transform Statement
```typescript
// Read tenant activity data from source
const tenantData = query.read(tenantActivity.dataset);

// Group by (with no group columns) to count distinct tenants and sum usage
// This effectively creates aggregations across the entire dataset
const summary = tenantData.groupBy(agg => ({
  // Count distinct OMSTenantId values
  distinctTenantCount: agg.countDistinct("OMSTenantId"),
  // Sum resource usage
  totalUsage: agg.sum("resourceUsage")
}));

// Write results to output dataset
query.write(summary, tenantSummary);
```

---

## Example 5: Window Functions and Ranking

### SCOPE Script
```typescript
// Read employee data
var employeeData = query.read(employees.dataset);

var result = query.code(
    `ranked =
    SELECT
        empId,
        name,
        department,
        salary,
        RANK() OVER (PARTITION BY department ORDER BY salary DESC) AS salaryRank
    FROM employeeTable;

    topEarners =
    SELECT * FROM ranked
    WHERE salaryRank <= 3;`,
    {
        employeeTable: employeeData,
    },
    {
        topEarners: topEarnersOutput.schema,
    }
);

query.write(result.topEarners, topEarnersOutput);
```

### Transform Statement
```typescript
// Read employee data from source
const employees = query.read(employees.dataset);

// Add a rank column based on the sorted order
const departmentStats = employees
  .select("empId", "name", "department", "salary")
  .withColumns((row, lang) => ({
    salaryRank: lang.rank().over({
      partitionBy: ["department"],
      orderBy: ["salary"]
    })
  }))
  // Filter to keep only top 3 earners per department
  .where(row => row.salaryRank.le(3));

query.write(departmentStats, topEarnersOutput);
```

---

## Example 6: Working with Script Variables

### SCOPE Script
```typescript
// Read log events data
var logsData = query.read(logs.dataset);

var result = query.code(
    `// Filter logs from the current window start time
    filteredLogs =
    SELECT
        logId,
        timestamp,
        eventType,
    FROM logsData
    WHERE timestamp >= @windowStart;`,
    {
        logsData: logsData,
    },
    {
        filteredLogs: recentLogs.schema,
    }
);

query.write(result.filteredLogs, recentLogs);
```

### Transform Statement
```typescript
// Read log events data from source
const logsData = query.read(logs.dataset);

// Filter logs where timestamp is greater than or equal to the window start time
// Note how @windowStart is translated to query.variables.windowStartTime
const filteredLogs = logsData
  .where(row => row.timestamp.ge(query.variables.windowStartTime))
  .select("logId", "timestamp", "eventType");

// Write filtered results to output
query.write(filteredLogs, recentLogs);
```

---

## Example 7: Data Aggregation and Analysis

### SCOPE Script
```scope
// Find unique product categories and sales regions
uniqueValues =
    SELECT DISTINCT
        productCategory,
        salesRegion
    FROM salesDataset;

// Calculate sales metrics by category and region
salesSummary =
    SELECT
        productCategory,
        salesRegion,
        COUNT(*) AS transactionCount,
        SUM(amount) AS totalSales,
        AVG(amount) AS averageSale,
        MAX(amount) AS highestSale
    FROM salesDataset
    GROUP BY productCategory, salesRegion;

// Add rankings within each region
rankedSales =
    SELECT
        *,
        ROW_NUMBER() OVER (PARTITION BY salesRegion ORDER BY totalSales DESC) AS categoryRank,
        SUM(totalSales) OVER (PARTITION BY salesRegion) AS regionTotal,
        (totalSales * 100) / SUM(totalSales) OVER (PARTITION BY salesRegion) AS percentOfRegion
    FROM salesSummary;
```

### Transform Statement
```typescript
// Find unique product categories and sales regions
const uniqueValues = salesDataset
  .select("productCategory", "salesRegion")
  .distinct();

// Calculate sales metrics by category and region
const salesSummary = salesDataset
  .groupBy(["productCategory", "salesRegion"], agg => ({
    transactionCount: agg.count(),
    totalSales: agg.sum("amount"),
    averageSale: agg.avg("amount"),
    highestSale: agg.max("amount")
  }));

// Add rankings within each region
const rankedSales = salesSummary
  .withColumns((x, lang) => ({
    categoryRank: lang.rank().over({
      partitionBy: ["salesRegion"],
      orderBy: ["totalSales"],
    }),
    regionTotal: lang.sum("totalSales").over({
      partitionBy: ["salesRegion"]
    }),
    percentOfRegion: x.totalSales.mul(100).div(
      lang.sum("totalSales").over({ partitionBy: ["salesRegion"] })
    )
  }));
```

---

## Example 8: Data Integration and Enrichment

### SCOPE Script
```scope
// Join customer data with order details
customerOrders =
    SELECT
        c.customerId,
        c.name,
        c.segment,
        c.contactEmail,
        o.orderId,
        o.orderDate,
        o.amount,
        o.status
    FROM customers AS c
    LEFT JOIN orders AS o ON c.customerId == o.customerId;

// Combine current and historical order data
allOrders =
    SELECT
        customerId,
        orderId,
        orderDate,
        amount,
        status,
        "Current" AS dataSource
    FROM customerOrders
    UNION ALL
    SELECT
        customerId,
        orderId,
        orderDate,
        amount,
        status,
        "Historical" AS dataSource
    FROM archivedOrders;

// Enrich data with customer status and handle missing values
enriched =
    SELECT
        customerId,
        orderId,
        COALESCE(name, "Unknown") AS customerName,
        COALESCE(contactEmail, phone, "No Contact") AS contactInfo,
        orderDate,
        amount,
        CASE
            WHEN status == "Completed" THEN "Fulfilled"
            WHEN status == "Shipped" THEN "In Transit"
            WHEN status == "Pending" THEN "Processing"
            ELSE "Unknown Status"
        END AS orderStatus,
        CASE
            WHEN amount > 1000 THEN "High Value"
            WHEN amount > 500 THEN "Medium Value"
            ELSE "Standard Value"
        END AS valueCategory,
        dataSource
    FROM allOrders;
```

### Transform Statement
```typescript
// Join customer data with order details
const customerOrders = customers
  .join(orders, "o", (left, right) => left.customerId.eq(right.customerId), "leftOuter");

// Combine current and historical order data
const currentOrders = customerOrders
  .withColumn("dataSource", (x, lang) => lang.string.literal("Current"));

const historicalOrders = archivedOrders
  .withColumn("dataSource", (x, lang) => lang.string.literal("Historical"));

const allOrders = currentOrders.union(historicalOrders, "all");

// Enrich data with customer status and handle missing values
const enriched = allOrders
  .withColumns((x, lang) => ({
    customerName: x.name.coalesce("Unknown"),
    contactInfo: x.contactEmail.coalesce(x.phone).coalesce("No Contact"),
    orderStatus: lang.case(x.status.eq("Completed"), "Fulfilled")
      .case(x.status.eq("Shipped"), "In Transit")
      .case(x.status.eq("Pending"), "Processing")
      .else("Unknown Status"),
    valueCategory: lang.case(x.amount.gt(1000), "High Value")
      .case(x.amount.gt(500), "Medium Value")
      .else("Standard Value")
  }));
```

---

## Example 9: Pure Aggregation Without Grouping

### SCOPE Script
```scope
// Calculate dataset-wide aggregates without grouping
totals =
    SELECT
        SUM(amount) AS totalSales,
        COUNT(*) AS transactionCount,
        AVG(amount) AS averageSale,
        MAX(amount) AS largestSale,
        MIN(amount) AS smallestSale
    FROM salesData;
```

### Transform Statement
```typescript
// Perform aggregations across the entire dataset without grouping
// When groupBy is called with no grouping columns, it performs aggregation across all rows
const totals = salesData.groupBy(agg => ({
  totalSales: agg.sum("amount"),
  transactionCount: agg.count(),
  averageSale: agg.avg("amount"),
  largestSale: agg.max("amount"),
  smallestSale: agg.min("amount")
}));
```

---

## Example 10: Complex CASE with Multiple Conditions

### SCOPE Script
```scope
classified =
    SELECT
        orderId,
        customerId,
        amount,
        orderDate,
        CASE
            WHEN amount > 10000 AND customerTier == "VIP" THEN "Priority-VIP"
            WHEN amount > 10000 THEN "Priority-Standard"
            WHEN amount > 1000 AND customerTier == "VIP" THEN "Regular-VIP"
            WHEN amount > 1000 THEN "Regular-Standard"
            ELSE "Basic"
        END AS classification,
        CASE orderType
            WHEN "online" THEN "Digital"
            WHEN "store" THEN "Physical"
            WHEN "phone" THEN "CallCenter"
            ELSE "Other"
        END AS channel
    FROM orders;
```

### Transform Statement
```typescript
const classified = orders
  .select("orderId", "customerId", "amount", "orderDate")
  .withColumns((x, lang) => ({
    classification: lang.case(
      x.amount.gt(10000).and(x.customerTier.eq("VIP")), "Priority-VIP"
    ).case(
      x.amount.gt(10000), "Priority-Standard"
    ).case(
      x.amount.gt(1000).and(x.customerTier.eq("VIP")), "Regular-VIP"
    ).case(
      x.amount.gt(1000), "Regular-Standard"
    ).else("Basic"),
    
    channel: lang.case(x.orderType.eq("online"), "Digital")
      .case(x.orderType.eq("store"), "Physical")
      .case(x.orderType.eq("phone"), "CallCenter")
      .else("Other")
  }));
```
