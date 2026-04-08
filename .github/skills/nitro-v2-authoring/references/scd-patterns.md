# SCD (Slowly Changing Dimension) Patterns

Patterns for implementing Slowly Changing Dimension Type 2 with versioning, change detection, and history tracking.

---

## SCD Type 2 Overview

SCD Type 2 maintains history by:
1. Adding `VersionStartDate` and `VersionEndDate` columns
2. Reading current snapshot and previous history
3. Using EXCEPT operations to detect changes
4. Updating version dates for changed rows

---

## Schema Definition

```typescript
import { Schema, column, StructuredStream } from "@nitro/nitro";

// Destination schema with versioning columns
export class MyEntityDstSchema extends Schema {
    EntityId = column.string("None", { description: "Primary key" });
    Status = column.string("None", { description: "Current status value" });
    // SCD Type 2 versioning columns
    VersionStartDate = column.dateTime("None");
    VersionEndDate = column.dateTime("None", { nullable: true });
}

// Extended schema for intermediate processing
export class SnapshotSchema extends MyEntityInputSchema {
    __tmp_generated_Id = column.string("None", {
        description: "Generated composite key for change detection",
    });
}

export class PriorHistorySchema extends MyEntityDstSchema {
    __tmp_generated_Id = column.string("None", {
        description: "Generated composite key for prior history",
    });
}
```

---

## SCD Activity Implementation

```typescript
import { ScopeActivity, ScopeActivityQuery, duration } from "@nitro/nitro";

export class MyEntityScdAct extends ScopeActivity {
    constructor() {
        super({
            name: "MyEntity_ScdAct",
            jobPriority: 91,
            tokens: 160,
            timeout: duration.fromDays(1),
            retryPolicy: { max: 1, retryIntervalInSeconds: 60 },
        });
    }

    definition(query: ScopeActivityQuery) {
        // Read current snapshot (input data)
        const currentSnapshot = query.read(myEntityInputView);
        
        // Read previous history (self-referencing dataset)
        const priorHistory = query.read(myEntityDst);

        // Step 1: Generate composite keys for change detection
        const snapshot = query.code(
            `Snapshot = 
             SELECT
                 string.Format("__tmp_{0}_{1}", EntityId, Source) AS __tmp_generated_Id,
                 *
             FROM CurrentSnapshot;`,
            { CurrentSnapshot: currentSnapshot },
            { Snapshot: new SnapshotSchema() }
        ).Snapshot;

        const priorHistoryWithKey = query.code(
            `PriorHistory = 
             SELECT
                 string.Format("__tmp_{0}_{1}", EntityId, Source) AS __tmp_generated_Id,
                 *
             FROM PriorHistoryInput;`,
            { PriorHistoryInput: priorHistory },
            { PriorHistory: new PriorHistorySchema() }
        ).PriorHistory;

        // Step 2: Apply SCD logic using EXCEPT operations
        const history = query.code(
            generateScdLogic(),
            { Snapshot: snapshot, PriorHistory: priorHistoryWithKey },
            { history: new MyEntityDstSchema() }
        ).history;

        query.write(history, myEntityDst);
    }
}
```

---

## SCD Logic in SCOPE

```typescript
function generateScdLogic(): string {
    return `
    #DECLARE PriorDate DateTime = @windowStart.AddDays(-1);
    
    // Separate closed (historical) from current records
    ClosedHistory = 
        SELECT EntityId, Status, Source, __tmp_generated_Id, VersionStartDate, VersionEndDate 
        FROM PriorHistory
        WHERE VersionEndDate != null;
    
    CurrentHistory = 
        SELECT EntityId, Status, Source, __tmp_generated_Id, VersionStartDate
        FROM PriorHistory
        WHERE VersionEndDate == null;

    // Extract comparison columns from current history
    PriorSnapshot = 
        SELECT EntityId, Status, Source, __tmp_generated_Id
        FROM CurrentHistory;

    // Find differences using EXCEPT
    Diff =
        SELECT EntityId, Status, Source, __tmp_generated_Id
        FROM Snapshot
        EXCEPT
        SELECT EntityId, Status, Source, __tmp_generated_Id
        FROM PriorSnapshot; 
    
    // Categorize changes: Added, Changed, Unchanged, Removed
    Added =
        SELECT __tmp_generated_Id FROM Diff
        EXCEPT
        SELECT __tmp_generated_Id FROM PriorSnapshot;

    Changed = 
        SELECT __tmp_generated_Id FROM Diff
        EXCEPT
        SELECT __tmp_generated_Id FROM Added;
     
    Unchanged = 
        SELECT __tmp_generated_Id FROM Snapshot
        EXCEPT
        SELECT __tmp_generated_Id FROM Diff;

    Removed =
        SELECT __tmp_generated_Id FROM PriorSnapshot
        EXCEPT
        SELECT __tmp_generated_Id FROM Snapshot;

    // Rows to close (Changed + Removed)
    ClosedRows = SELECT * FROM Changed; 
     
    UnchangedRows =
        SELECT * FROM Unchanged 
        UNION ALL
        SELECT * FROM Removed;

    // Close changed records (set VersionEndDate)
    CurrentClosedHistory = 
        SELECT h.*, (DateTime?)@PriorDate AS VersionEndDate
        FROM CurrentHistory AS h 
        LEFT SEMIJOIN ClosedRows AS r 
        ON h.__tmp_generated_Id == r.__tmp_generated_Id;
    
    // Keep unchanged records open
    CurrentUnchangedHistory =
        SELECT h.*, (DateTime?)null AS VersionEndDate
        FROM CurrentHistory AS h
        LEFT SEMIJOIN UnchangedRows AS u
        ON h.__tmp_generated_Id == u.__tmp_generated_Id;

    // Add new records with current window as VersionStartDate
    CurrentAddedHistory =
        SELECT d.*, @windowStart AS VersionStartDate, (DateTime?)null AS VersionEndDate
        FROM Diff AS d;

    // Rebuild current history
    CurrentHistory =
        SELECT * FROM CurrentUnchangedHistory 
        UNION ALL
        SELECT * FROM CurrentAddedHistory; 

    // Final output: All history combined
    History =
        SELECT * FROM ClosedHistory 
        UNION ALL 
        SELECT * FROM CurrentClosedHistory 
        UNION ALL
        SELECT * FROM CurrentHistory; 

    // Filter invalid records
    history = 
        SELECT EntityId, Status, Source, __tmp_generated_Id, VersionStartDate, VersionEndDate 
        FROM History
        WHERE (VersionEndDate IS NULL) OR (VersionStartDate <= VersionEndDate);
    `;
}
```

---

## Key Concepts

| Concept | Description |
|---------|-------------|
| `VersionStartDate` | When the record version became active |
| `VersionEndDate` | When the record version was superseded (NULL = current) |
| `__tmp_generated_Id` | Composite key for identifying unique entities |
| `EXCEPT` | Set operation to find differences between datasets |
| `LEFT SEMIJOIN` | Filter rows based on existence in another table |
| Self-referencing read | Reading the output dataset as prior history |

---

## Change Detection Categories

| Category | Description | VersionEndDate |
|----------|-------------|----------------|
| **Added** | New entity not in prior history | NULL (current) |
| **Changed** | Entity exists but values differ | Prior closed, new opened |
| **Unchanged** | Entity exists with same values | NULL (current) |
| **Removed** | Entity in prior but not in current | Closed with current date |

---

## Best Practices

1. **Composite Keys**: Use `string.Format()` to create reliable composite keys
2. **Self-Referencing**: The output dataset serves as input for prior history
3. **Date Handling**: Use `@windowStart.AddDays(-1)` for closing dates
4. **Nullable VersionEndDate**: NULL indicates the current version
5. **Filter Invalid**: Ensure `VersionStartDate <= VersionEndDate` for closed records

---

## EXCEPT Operations Summary

```sql
-- Find all differences (new + changed)
Diff = Snapshot EXCEPT PriorSnapshot;

-- Find only new records (not in prior at all)
Added = Diff.__tmp_generated_Id EXCEPT PriorSnapshot.__tmp_generated_Id;

-- Find changed records (were in prior, but values changed)
Changed = Diff.__tmp_generated_Id EXCEPT Added.__tmp_generated_Id;

-- Find unchanged records
Unchanged = Snapshot.__tmp_generated_Id EXCEPT Diff.__tmp_generated_Id;

-- Find removed records
Removed = PriorSnapshot.__tmp_generated_Id EXCEPT Snapshot.__tmp_generated_Id;
```

---

## LEFT SEMIJOIN for Filtering

The `LEFT SEMIJOIN` operation keeps rows from the left table that have a match in the right table:

```sql
-- Close records that are in ClosedRows
CurrentClosedHistory = 
    SELECT h.*, (DateTime?)@PriorDate AS VersionEndDate
    FROM CurrentHistory AS h 
    LEFT SEMIJOIN ClosedRows AS r 
    ON h.__tmp_generated_Id == r.__tmp_generated_Id;
```

This is more efficient than a regular JOIN when you only need to filter by existence.
