# Attachment Download and Handling

## Overview

Use the `download-attachment.ps1` script to download attachments from ADO work items.

**Script location**: `.github/skills/azure-devops/scripts/download-attachment.ps1`

---

## Basic Usage

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# List all attachments first
& "$scriptDir/download-attachment.ps1" -Id <WORK_ITEM_ID> -ListOnly

# Download all attachments to analyze
& "$scriptDir/download-attachment.ps1" -Id <WORK_ITEM_ID> -OutputDir ".\ado-attachments"
```

---

## ⚠️ Important Notes on Downloaded Files

The script uses `az devops invoke` which properly handles Azure DevOps authentication. However, some downloaded files may still have issues:

- **IRM/DRM protected Office documents**: Files download successfully but cannot be parsed programmatically due to encryption. These require manual opening in Office applications.
- **Binary files**: Excel (.xlsx), Word (.docx) files need appropriate libraries (openpyxl, python-docx) to parse.

---

## Handling Unparseable Files

### IRM-Protected Files

First open the file for the user, then ask them to copy the content:

```powershell
# Open the file in the default application (Excel, Word, etc.)
Start-Process "<workspace>/ado-attachments/<filename>"
```

Then inform the user:
> "I've opened the attachment in your default application. The file appears to be IRM-protected and cannot be parsed programmatically.
> 
> **Please do one of the following:**
> 1. **Copy/paste** the relevant data from the file into this chat, OR
> 2. **Save as CSV**: In Excel, go to File → Save As → choose 'CSV (Comma delimited)' and save to: `<workspace>/ado-attachments/<filename>.csv`
> 
> **What I need from the file:**
> - [Describe the specific data columns/content you need based on the task]"

### Playwright-Enabled Environments

If `mcp_playwright_*` tools are available, you can use browser automation to navigate to the ADO work item and interact with the attachment directly through the browser.

---

## Detecting IRM-Protected Files

You can detect IRM-protected Excel files by these errors:
- `xlsx-cli`: "ECMA-376 Encrypted file missing /EncryptionInfo"
- `openpyxl` (Python): "File is not a zip file"
- `msoffcrypto` (Python): Decryption fails even with empty password

The file header will show OLE compound document signature: `D0 CF 11 E0` (bytes: 208 207 17 224)

---

## Full Workflow: Analyze ADO with Attachments

### Step 1: Get Work Item Details with Relations

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# MUST use the script - it handles formatting and error cases
& "$scriptDir/get-workitem.ps1" -Id <WORK_ITEM_ID> -ExpandRelations
```

### Step 2: Analyze Description

Parse the `System.Description` field for:
- **Problem statement** - What needs to be fixed/implemented
- **Expected behavior** - What the outcome should be
- **Attachment references** - Look for mentions like "see attachment", "attached file", "详见附件"

### Step 3: Download Attachments (if any)

If the work item has attachments (check `relations` array where `rel == "AttachedFile"`):

```powershell
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# List all attachments first
& "$scriptDir/download-attachment.ps1" -Id <WORK_ITEM_ID> -ListOnly

# Download all attachments to analyze
& "$scriptDir/download-attachment.ps1" -Id <WORK_ITEM_ID> -OutputDir ".\ado-attachments"
```

### Step 4: Analyze Attachments

Read file contents based on type. For binary formats (`.xlsx`, `.docx`), use the Excel COM automation approach below.

---

## 📊 Analyzing Excel Files with PowerShell COM

For Excel files that are NOT IRM-protected, use Excel COM automation to read content programmatically:

### Basic: Read All Sheets Overview

```powershell
$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$wb = $excel.Workbooks.Open("$pwd\ado-attachments\filename.xlsx")

# List all sheets and their data
foreach ($ws in $wb.Worksheets) {
    Write-Host "=== Sheet: $($ws.Name) ==="
    $usedRange = $ws.UsedRange
    for ($row = 1; $row -le [Math]::Min($usedRange.Rows.Count, 50); $row++) {
        $line = @()
        for ($col = 1; $col -le $usedRange.Columns.Count; $col++) {
            $line += $ws.Cells.Item($row, $col).Text
        }
        Write-Host ($line -join "`t")
    }
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($usedRange) | Out-Null
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($ws) | Out-Null
}

$wb.Close($false)
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($wb) | Out-Null
$excel.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($excel) | Out-Null
```

### Extract Specific Column Values

```powershell
$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$wb = $excel.Workbooks.Open("$pwd\ado-attachments\filename.xlsx")
$ws = $wb.Worksheets.Item(1)  # First sheet

# Extract values from a specific column (e.g., column 7)
# TODO: Adjust row range (4-100) based on your data
# TODO: Replace 7 with your target column index
$values = @(4..100 | ForEach-Object {
    $val = $ws.Cells.Item($_, 7).Text.Trim()
    if ($val -ne '') { $val }
})

Write-Host "=== Extracted Values ==="
$values | ForEach-Object { Write-Host $_ }
Write-Host "`nTotal: $($values.Count)"

$wb.Close($false)
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($ws) | Out-Null
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($wb) | Out-Null
$excel.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($excel) | Out-Null
```

### Read Row-by-Row with Column Headers

```powershell
$excel = New-Object -ComObject Excel.Application
$excel.Visible = $false
$wb = $excel.Workbooks.Open("$pwd\ado-attachments\filename.xlsx")
$ws = $wb.Worksheets.Item(1)

# Read column headers from specific row
Write-Host "Column headers from row 3:"
for ($col = 1; $col -le 10; $col++) {
    Write-Host "Col $col : $($ws.Cells.Item(3, $col).Text)"
}

# Read data rows
Write-Host "`nData starting from row 4:"
for ($row = 4; $row -le 60; $row++) {
    $rowData = @()
    for ($col = 1; $col -le 7; $col++) {
        $rowData += $ws.Cells.Item($row, $col).Text
    }
    $line = $rowData -join " | "
    if (($rowData | Where-Object { $_.Trim() -ne '' }).Count -gt 0) {
        Write-Host "Row $row : $line"
    }
}

$wb.Close($false)
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($ws) | Out-Null
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($wb) | Out-Null
$excel.Quit()
[System.Runtime.Interopservices.Marshal]::ReleaseComObject($excel) | Out-Null
```

### ⚠️ Important Notes

1. **COM requires Excel installed**: This approach only works on Windows machines with Microsoft Excel installed
2. **Clean up COM objects**: Always call `ReleaseComObject` to prevent Excel processes from hanging
3. **Close without saving**: Use `$wb.Close($false)` to avoid save prompts
4. **IRM-protected files**: COM will still fail on IRM-protected files - fall back to manual user extraction

### Step 5: Synthesize and Execute

After collecting all context:
1. Summarize the complete requirements
2. Identify affected files/components
3. Create implementation plan
4. Execute the changes
5. Update the ADO work item with progress

---

## Example: Full ADO Analysis Flow

```powershell
# Set script directory
$scriptDir = "$env:WORKSPACE/.github/skills/azure-devops/scripts"

# 1. Get work item with attachments (use script!)
$wi = & "$scriptDir/get-workitem.ps1" -Id 6807841 -ExpandRelations -Raw | ConvertFrom-Json

# 2. Show description
$wi.fields.'System.Description'

# 3. Check for attachments
$attachments = $wi.relations | Where-Object { $_.rel -eq "AttachedFile" }
$attachments | ForEach-Object { $_.attributes.name }

# 4. Download if exists (use script!)
if ($attachments) {
    & "$scriptDir/download-attachment.ps1" -Id 6807841 -OutputDir ".\ado-attachments"
}

# 5. Read and analyze attachment content
Get-ChildItem ".\ado-attachments" | ForEach-Object {
    Write-Host "=== $($_.Name) ===" -ForegroundColor Cyan
    if ($_.Extension -in @('.txt', '.md', '.json', '.csv', '.log')) {
        Get-Content $_.FullName
    }
}
```
