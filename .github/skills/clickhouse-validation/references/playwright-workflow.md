# Playwright UI Workflow

Step-by-step instructions for using Playwright to interact with DORA SQL Lab.

## Step 1: Navigate to DORA SQL Lab

```javascript
mcp_playwright_browser_navigate({ url: "https://dora-dashboards.core.microsoft.com/dora/sqllab/" })
```

## Step 2: Take a Page Snapshot

Use `mcp_playwright_browser_snapshot` to get the current page state and identify UI elements:

```javascript
mcp_playwright_browser_snapshot()
```

## Step 3: Create a New Query Tab

Click the "Add tab" button to create a new query:

```javascript
mcp_playwright_browser_click({ element: "Add tab button", ref: "<ref_from_snapshot>" })
```

## Step 4: Set Query in Ace Editor

Use the Ace Editor API to set the query content:

```javascript
mcp_playwright_browser_run_code({
  code: `async (page) => {
    const result = await page.evaluate(() => {
      const editors = document.querySelectorAll('.ace_editor');
      let visibleEditor = null;
      for (const ed of editors) {
        if (ed.offsetParent !== null && ed.offsetWidth > 0) {
          visibleEditor = ed;
          break;
        }
      }
      
      if (!visibleEditor) return 'No visible editor';
      
      const env = visibleEditor.env;
      if (env && env.editor) {
        env.editor.setValue(\`YOUR_SQL_QUERY_HERE\`, 1);
        return 'Query set successfully';
      }
      return 'No ace instance';
    });
    return result;
  }`
})
```

## Step 5: Execute the Query

Click the "Run" button:

```javascript
mcp_playwright_browser_click({ element: "Run button", ref: "<run_button_ref>" })
```

## Step 6: Read Results from Snapshot

Take another snapshot to see the query results:

```javascript
mcp_playwright_browser_snapshot()
```

## Step 7: Download CSV for Large Result Sets (Optional)

When query results are large (100+ rows), download CSV files for local comparison:

**Option A: Click the "Download to CSV" link**

After running a query, find the "Download to CSV" link in the snapshot and click it:

```javascript
mcp_playwright_browser_click({ element: "Download to CSV", ref: "<download_link_ref>" })
```

**Option B: Direct API download via URL**

Extract the export URL from the snapshot (e.g., `/api/v1/sqllab/export/X0nPo-3rL/`) and use it directly:

```javascript
mcp_playwright_browser_run_code({
  code: `async (page) => {
    const link = await page.locator('a:has-text("Download to CSV")').getAttribute('href');
    return link;
  }`
})
```

Then navigate to download:
```javascript
mcp_playwright_browser_navigate({ url: "https://dora-dashboards.core.microsoft.com/api/v1/sqllab/export/X0nPo-3rL/" })
```

---

## Playwright Tips

1. **Use snapshots frequently** to get current element refs
2. **Use `run_code` for complex interactions** that require JavaScript
3. **Force clicks work** when elements are overlapped: `click({ force: true })`
4. **Ace Editor API** is more reliable than keyboard input: `env.editor.setValue(query, 1)`

## Quick Reference

| Action | Playwright Tool |
|--------|----------------|
| Navigate to URL | `mcp_playwright_browser_navigate` |
| Get page state | `mcp_playwright_browser_snapshot` |
| Click element | `mcp_playwright_browser_click` |
| Type text | `mcp_playwright_browser_type` |
| Run JavaScript | `mcp_playwright_browser_run_code` |
| Wait for element | `mcp_playwright_browser_wait_for` |
