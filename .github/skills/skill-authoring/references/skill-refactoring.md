# Skill Refactoring Guide

Detailed guidance for restructuring skills to improve maintainability while preserving value.

## The 5 Refactoring Strategies

### Strategy Priority (Most to Least Preferred)

| Priority | Strategy | When to Use | Content Preserved? |
|----------|----------|-------------|-------------------|
| 1️⃣ | **Move to References** | Detailed examples, templates, step-by-step guides | ✅ 100% |
| 2️⃣ | **Consolidate** | Multiple similar sections, repeated patterns | ✅ 90%+ |
| 3️⃣ | **Tabularize** | Verbose explanations, lists with descriptions | ✅ 80%+ |
| 4️⃣ | **Collapse Details** | Optional/advanced content | ✅ In `<details>` |
| 5️⃣ | **Delete** | Truly redundant, outdated, or obvious content | ❌ No |

---

## Strategy 1: Move to References (PREFERRED)

**When**: Content is valuable but verbose (detailed examples, step-by-step guides, code templates)

**How**:
1. Create `references/{topic}.md`
2. Move full content there
3. Replace in SKILL.md with summary + link

> ⚠️ **Important**: If the reference content is long and contains concrete examples (code, step-by-step procedures), do NOT add a summary in SKILL.md. Only add a link. Otherwise, Copilot may read only the summary and skip the concrete content in the reference file.

**Example**:

```markdown
<!-- BEFORE in SKILL.md (100 lines) -->
#### Step B: Find Entity ID from Exposed Views

To query upstream dependencies, you need the **entity ID**...

1. **Identify the builder/config file**...
   - Example: `BizChat_AV.ts` is the builder...
   
2. **Scan `src/AlwaysOn/exposeViews/` folder**...
   ```powershell
   grep_search { query: "from.*BizChat_AV"...
   ```
   
[...80 more lines of detailed instructions...]

<!-- AFTER in SKILL.md (5 lines) -->
#### Step B: Find Entity ID

📖 **Detailed Reference:** See [references/entity-discovery.md](references/entity-discovery.md)

```

---

## Strategy 2: Consolidate Similar Sections

**When**: Multiple sections cover similar topics or have repeated patterns

**Example**:

```markdown
<!-- BEFORE (70 lines - 7 separate subsections) -->
### ADF Quota Exceeded
**Error:** `User has exceeded...`
**Solution:** List ADFs, delete old ones...

### Missing DLLs
**Error:** Missing `.dll` files...
**Solution:** Run `yarn compile`...

### Test Date Issues
**Error:** "Directory does not exist"...
[...5 more similar sections...]

<!-- AFTER (15 lines - 1 consolidated table) -->
## Common Issues

| Error | Cause | Solution |
|-------|-------|----------|
| `quota exceeded` | Too many ADFs | `list_test_adfs` → delete old ones |
| Missing DLLs | Not compiled | `yarn compile` |
| "Directory does not exist" | Date too old | Use recent date (today - 5 days) |
| ... | ... | ... |
```

---

## Strategy 3: Tabularize Verbose Text

**When**: Lists with descriptions, repeated patterns, option explanations

**Example**:

```markdown
<!-- BEFORE (20 lines) -->
**Date validation rules:**
- Read current test file to check hardcoded date
- **If date is within 7 days of today:** Auto-approve, no user confirmation needed
- **If date is older than 7 days:** Ask user for confirmation
  - Suggest recent date: **today - 5 days**
  - Prompt: "Test date [old date] is more than 7 days old..."

**Minimize COGS by using smallest effective window:**
- Hourly pipeline: Use **1 hour** window
  - Example: `dateTime.utc(2026, 1, 1, 0)` to `dateTime.utc(2026, 1, 1, 1)`
- Daily pipeline: Use **1 day** window
  - Example: `dateTime.utc(2026, 1, 1)` to `dateTime.utc(2026, 1, 2)`

<!-- AFTER (8 lines) -->
| Rule | Condition | Action |
|------|-----------|--------|
| Date validation | Within 7 days | Auto-approve |
| Date validation | Older than 7 days | Ask user (suggest today - 5 days) |
| Test window | Hourly pipeline | 1 hour |
| Test window | Daily pipeline | 1 day |
```

---

## Strategy 4: Collapse with `<details>`

**When**: Optional, advanced, or rarely-needed content

**Example**:

```markdown
<!-- BEFORE -->
## Full Code Template

```typescript
import * as path from "path";
import { dateTime } from "@nitro/nitro";
// ...50 lines of code...
```

<!-- AFTER -->
<details>
<summary>Full Code Template (click to expand)</summary>

```typescript
import * as path from "path";
// ...same code...
```
</details>
```

---

## Strategy 5: Delete (LAST RESORT)

**When**: Content is truly redundant, outdated, or states the obvious

**Safe to delete**:
- "Save the file after editing"
- Duplicate information appearing in multiple sections
- Outdated commands or deprecated workflows
- Verbose explanations of obvious concepts

**NEVER delete**:
- Critical rules or warnings
- Working code examples
- Error handling guidance
- Step-by-step workflows (move to references instead)

---

## What to Preserve vs Move vs Delete

| Content Type | Action | Reason |
|--------------|--------|--------|
| **Critical rules** (⚠️ MANDATORY, CRITICAL) | Keep in SKILL.md | Must be seen immediately |
| **Quick reference tables** | Keep in SKILL.md | Fast lookup value |
| **TODO templates/checklists** | Keep in SKILL.md | Benefits entire workflow |
| **Short code snippets** (<100 lines) | Keep inline | Inline reference |
| **Long code templates** (>100 lines) | Move to separate `references/` file | Keep any file scannable |
| **Detailed examples** (multi-line code blocks) | Move to `references/` | Valuable but verbose |
| **Step-by-step workflows** | Move to `references/` | Important but long |
| **Troubleshooting tables** | Keep in SKILL.md | Frequently needed |
| **Verbose explanations** | Tabularize or move | Can be condensed |
| **Obvious instructions** | Delete | "Save the file", "Run the command" |
| **Duplicate content** | Delete one copy | Keep single source of truth |

---

## Iterative Refactoring Workflow

**⚠️ CRITICAL: Never refactor all at once.** Follow this incremental process:

```
User: "This skill file is too long, please simplify it"

Agent:
1. Count current lines
2. Identify largest sections
3. Propose ONE change:
   > "SKILL.md is currently 920 lines. The 'Analyze Requirements' section 
   > (lines 150-380) is 230 lines of detailed examples.
   > 
   > **Proposal**: Move to `references/analyze-requirements.md`
   > - Keep 10-line summary in SKILL.md
   > - Full content preserved in reference
   > - Estimated reduction: ~220 lines
   > 
   > Proceed with this change?"

4. Wait for user approval
5. Apply change
6. Report: "SKILL.md now 700 lines (was 920). Continue?"
7. Repeat until target met or user satisfied
```

---

## Good vs Bad Refactoring

### ❌ BAD: Delete valuable content

```
Before (100 lines): Detailed entity ID discovery process with examples
After (5 lines): "Find the entity ID"
Problem: Lost critical how-to information
```

### ✅ GOOD: Move to reference

```
Before SKILL.md (100 lines): Detailed entity ID discovery process
After SKILL.md (10 lines): Summary + link to reference
After references/entity-discovery.md (100 lines): Full content preserved
Result: Same total content, shorter main file
```

### ❌ BAD: Over-aggressive tabularization

```
Before: Step-by-step workflow with code examples
After: Single table with no code
Problem: Lost actionable details
```

### ✅ GOOD: Smart consolidation

```
Before: 7 separate "Common Issues" subsections (70 lines)
After: 1 consolidated table (15 lines)
Result: Same info, better scannable
```

---

## Decision Tree

```
Does the content benefit the ENTIRE skill workflow?
├── YES (global: quick reference, TODO list, critical rules)
│   └── Keep in SKILL.md
└── NO (local: detailed description of ONE step)
    └── Is the section longer than ~100 lines?
        ├── YES → Move to references/
        └── NO → Is it redundant/duplicate?
            ├── YES → Delete
            └── NO → Keep or consolidate/tabularize
```

**Key distinction**:
- **Global content** (benefits entire workflow): Quick reference tables, TODO templates, critical rules, checklists → Keep in SKILL.md
- **Local content** (details for one step): Step-by-step guides, code examples, detailed explanations → Move to references/ if >100 lines

---

## Refactoring Checklist

Before proposing changes, verify:

- [ ] Most valuable content (workflows, examples) goes to references, NOT deleted
- [ ] Critical rules stay in main SKILL.md
- [ ] After refactoring, agent can still execute the skill successfully
- [ ] User approved each major change before applying
- [ ] Reference files are properly linked from SKILL.md
