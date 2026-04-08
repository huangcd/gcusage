# ESA Guidelines & Reference

Reference documentation for creating and editing Event Schema Agreements (ESAs).

---

## Official Documentation

Before creating or editing any ESA, read the official IDEAsComSchema guidelines:

1. **[ESA Template](https://o365exchange.visualstudio.com/O365%20Core/_git/IDEAsComSchema?path=/sources/dev/Blackstone/Definitions/EventSourceAgreements/EventSourceAgreement_Template.md&version=GBmaster)** - Required structure and sections
2. **[ESA Dos and Don'ts](https://o365exchange.visualstudio.com/O365%20Core/_git/IDEAsComSchema?path=/sources/dev/Blackstone/Definitions/EventSourceAgreements/EventSourceAgreement_DosAndDonts.md&version=GBmaster)** - Best practices and common mistakes

```powershell
# Clone next to NitroUMDP if not already present
$reposRoot = (git rev-parse --show-toplevel) | Split-Path
cd $reposRoot
git clone https://o365exchange.visualstudio.com/O365%20Core/_git/IDEAsComSchema
```

**Local paths** (if IDEAsComSchema is cloned):
```
Blackstone/Definitions/EventSourceAgreements/EventSourceAgreement_Template.md
Blackstone/Definitions/EventSourceAgreements/EventSourceAgreement_DosAndDonts.md
```

---

## Before You Start

1. **Read the official template and Dos/Don'ts** (links above)
2. **Check if an ESA already exists** for the partner dataset or feature
3. If an ESA exists, **edit the existing document** rather than creating a new one
4. Both markdown (`.md`) and JSON schema (`.json`) files should be updated/created

---

## Check for Existing ESA

```powershell
$reposRoot = (git rev-parse --show-toplevel) | Split-Path
$schemaRepoPath = "$reposRoot\IDEAsComSchema"
$agreementsPath = "$schemaRepoPath\sources\dev\Blackstone\Definitions\EventSourceAgreements\Agreements"
$schemasPath = "$schemaRepoPath\sources\dev\Blackstone\Definitions\Schemas"

# Search for existing ESA by feature/partner name
$featureName = "{FeatureName}"  # e.g., "Outlook", "BizChat", "CUD"

# Check markdown ESAs
Get-ChildItem -Path $agreementsPath -Filter "*.md" | Where-Object { $_.Name -match $featureName }

# Check JSON schemas  
Get-ChildItem -Path $schemasPath -Filter "*.json" | Where-Object { $_.Name -match $featureName }
```

---

## ESA Dos and Don'ts

From the [official Dos and Don'ts](https://o365exchange.visualstudio.com/O365%20Core/_git/IDEAsComSchema?path=/sources/dev/Blackstone/Definitions/EventSourceAgreements/EventSourceAgreement_DosAndDonts.md&version=GBmaster):

### Do

- **Reference Glossary**: Provide concise definitions; screenshots of Product UX are OK if helpful
- **Telemetry**: Articulate events and schema contracts; include unique field definitions under Additional Clauses
- **Event Sink**: Include data source location and freshness requirements (standard: 1 hour)
- **Privacy**: Confirm primary/secondary copy status; link to 1CS Assessment
- **Change Management**: Use DLs (not individual emails): `udpsrcannc@microsoft.com`, `cia_o365@microsoft.com`
- **Stakeholders**: Include UDP EM/PM (Jessica Lu, Vivek Manju), Blackstone FC, and Product Team DRI

### Don't

- **Reference Glossary**: Don't provide verbose feature descriptions
- **Telemetry**: Don't copy-paste all schema fields that are already documented elsewhere
- **Telemetry**: Don't include overly specific metrics/reports details (they change dynamically)
- **Telemetry**: Don't use terms without defining them in the glossary
- **Change Management**: Don't include individual email addresses (they may leave)
- **Stakeholders**: Don't assume verbal sign-off; document explicitly with date

---

## File Locations in IDEAsComSchema

| File Type | Path | Purpose |
|-----------|------|---------|
| ESA Markdown | `Blackstone/Definitions/EventSourceAgreements/Agreements/` | Human-readable ESA documentation |
| JSON Schema | `Blackstone/Definitions/Schemas/` | Machine-readable schema contract |
| Enums | `Blackstone/Definitions/Enums/` | Enumeration definitions |
| Namespaces | `Blackstone/Definitions/Namespaces/` | Namespace references |
