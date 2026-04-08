# PM Routing & Email Templates

## Dimension → PM Group Mapping

| Dimension | Group | PM Routing |
|-----------|-------|------------|
| Product | A | Vivek Manju |
| Feature | A | Vivek Manju |
| FeatureEntryPoint | A | Vivek Manju |
| FeatureActionType | A | Vivek Manju |
| AppPlatform | B | Self-lookup first, then Girish/Ravali/Chris |
| ClientOS | B | Self-lookup first, then Girish/Ravali/Chris |
| DeviceType | B | Self-lookup first, then Girish/Ravali/Chris |
| UserSelectedModel | C | Chris Cook |
| ApplicationSurface | C | Chris Cook |
| PromptInvocation | C | Chris Cook |
| CopilotEntryPoint | C | Chris Cook |
| Language | C | Chris Cook |
| CopilotSurface | C | Chris Cook |
| ClientAppReleaseChannel | C | Chris Cook |
| DeploymentRing | C | Chris Cook |
| ProductName | C | Chris Cook |
| ProductCategory | C | Chris Cook |
| InputMethod | C | Chris Cook |
| UserLicenseType | C | Chris Cook |

## Group Recipients

| Group | To | Cc |
|-------|-----|----|
| A | vivekum@microsoft.com | chcoo@microsoft.com; xiaywu@microsoft.com; chenjia@microsoft.com; qiac@microsoft.com; jialu@microsoft.com; odinemail@microsoft.com |
| B (no self-match) | Girish.Raghupati@microsoft.com; Ravali.Sabbani@microsoft.com; chcoo@microsoft.com | xiaywu@microsoft.com; chenjia@microsoft.com; qiac@microsoft.com; jialu@microsoft.com; odinemail@microsoft.com |
| C | chcoo@microsoft.com | xiaywu@microsoft.com; chenjia@microsoft.com; qiac@microsoft.com; jialu@microsoft.com; odinemail@microsoft.com |

## Email Template

**Subject:** `[{DimensionName}][{YYYY-MM-DD}] Need help to assign standard dimension values`

**Body:**

```
Hi {PM_Name},

We found {count} unmatched {DimensionName} values from {date} data.
Please assign the standard values in the table below and reply to this email.

| # | {RawColumn(s)} | ActionCount | UserCount | Standard{DimensionName} (please fill) |
|---|----------------|-------------|-----------|---------------------------------------|
| 1 | {value}        | {count}     | {users}   |                                       |
...

Notes:
- Leave "Standard{DimensionName}" blank if you want to map to "Unknown" (Key = -1)
- For existing standard values, refer to: {resource_file_path_or_link}

Thanks,
ODIN Infra Team
```

## Group B Self-Lookup Rules

For AppPlatform / ClientOS / DeviceType, try to resolve without PM by searching existing CSV:

1. Read `DimMapping_{Dimension}.csv`
2. Search for rows sharing same `App_Platform` or `OS_Name` with the unmatched combo
3. Determine standard value from the existing pattern:
   - `Other` App_Platform → AppPlatform=Unknown, DeviceType=Unknown
   - `Desktop` App_Platform → AppPlatform=App, DeviceType=PC
   - `Web` App_Platform → AppPlatform=Web, DeviceType=PC
   - `Mobile` App_Platform → AppPlatform=App, DeviceType=Phone
   - `Linux` OS_Name → ClientOS=Linux
   - `Proprietary development*` OS_Name → ClientOS=Unknown
   - Empty/Unknown Device_Type → treat same as "Unknown"
4. If confident match → ✅ auto-resolve (no email); if uncertain → ⏳ email Group B
