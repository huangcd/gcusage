# Repository Reference

Supplementary detail for the repos listed in SKILL.md's "Repository Dependencies" table. See SKILL.md for clone commands and primary key paths.

---

## IDEASRapidIQ — Key Files

| File | Purpose |
|------|---------|
| `src/data/metricMetadata.ts` | Metric definitions, field dependencies, calculation logic |
| `src/data/sqlTemplates.ts` | SQL template strings used in metric queries |
---

## NitroPF — Key Files

Base path: `sources/dev/NitroPF/src/BizChat/RapidIQ/`

| File / Folder | Purpose |
|---------------|--------|
| `CUUD_Common_Sketch.ts` | Shared CUUD field selections |
| `CUUD_Common.ts` | Dimension mapping constants |
| `UserSketches/*.ts` | Per-sketch field selections and derived fields |

---

## DORA — Key Files

| File | Purpose |
|------|---------|
| `src/NRTJobScheduler/IntermediateTable.cs` | Intermediate table column mappings |
| `configs/TableSchema/*.json` | Table schema definitions |

---

## Data Flow

| Stage | Repo | Role |
|-------|------|------|
| 1 | External Data Sources | Raw telemetry (Office, partner, third-party) |
| 2 | **NitroUMDP** (CUUD) | Pulls from external views, transforms & enriches |
| 3 | **DORA** and **NitroPF** | Intermediate table aggregation |
| 4 | **IDEASRapidIQ** | Final Agile metric calculation |

```powershell
# Clone sibling repos next to NitroUMDP
$reposRoot = (git rev-parse --show-toplevel) | Split-Path
cd $reposRoot
git clone https://o365exchange.visualstudio.com/O365%20Core/_git/IDEASRapidIQ
git clone https://office.visualstudio.com/OE/_git/DORA
git clone https://o365exchange.visualstudio.com/O365%20Core/_git/NitroPF
```