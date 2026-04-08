# Outcome Registration (PLSInterfaces)

## Overview

Outcome registration assigns Outcome IDs in the **PLSInterfaces** catalog before any outcome extension can be published.

---

## Gather User Inputs

Collect all required inputs before running any commands. **Do not proceed to Step 2 until all questions are answered.**

### Q1 — Entity Profiles

Ask: **"Which entity profiles should these outcomes be registered for?"** (multiple selection allowed)

| Entity Profile | Entity File |
|---|---|
| `IDEAsCommercialUserProfile` | `IDEAsCommercialUserProfile.ts` |
| `IDEAsConsumerPuid` | `IDEAsConsumerPuid.ts` |
| `IDEAsDeviceProfile` | `IDEAsDeviceProfile.ts` |
| `IDEAsTenantProfile` | `IDEAsTenantProfile.ts` |
| `IDEAsCommercialSubscriptionsProfile` | `IDEAsCommercialSubscriptionsProfile.ts` |
| `Mc1BaseProfile` | `Mc1BaseProfile.ts` |
| `MuidProfile` | `MuidProfile.ts` |
| `TopParentOrganization` | `TopParentOrganization.ts` |

### Q2 — Outcome Types per Entity

For each selected entity, ask: **"Which outcome types do you want to register?"**

- `UserActive` — 7 outcomes
- `Engaged` — 2 outcomes (RL7 and RL28 only)
- `UserLifeCycle` — 36 outcomes (6 lifecycle states × 6 time windows)
- `featureAction` — 6 per action type (Daily + 5 rolling windows). Sub-question required (see Q2.5 below)
- `Custom` — user provides outcome list manually

### Q2.5 — Feature Action Types (if `featureAction` selected)

Ask: **"Which feature action types do you want to register?"** (multiple selection allowed)

Common types:
- `IsSeen` — feature was rendered and surfaced to the user
- `IsKept` — user accepted a suggestion from the intelligence feature
- `IsPostKept` — user performed a follow-up action after accepting (e.g., sent a Copilot-drafted email)
- `IsRejected` — user rejected a response from the feature
- Other — user may provide a custom action type name

Each selected action type generates **6 outcomes** (one per time window: Daily, InLast7Days, InLast28Days, InLast30Days, InLast90Days, InLast180Days).

### Q3a — Dataset/Product Name (for standard types)

If user selected `UserActive`, `Engaged`, `UserLifeCycle`, or `featureAction`, ask:
**"What is the dataset/product name?"**

**Validation rules:**
- Max 50 characters
- No spaces, underscores (`_`), or dashes (`-`)
- Must NOT start with: `IDEAS`, `CDP`, `MDP`, `SCI`, `IKS`, `UDP`, `DDP`, `PGS`, `DIGITALANALYTICS`, `OGA`, `MSAI`, `ASHA`
- Must NOT contain: `Extension`, `Outcome`, `Dimension`, `Dim`

### Q3b — Custom Outcome List (for custom type)

If user selected `Custom`, ask them to provide:

```json
[
  { "OutcomeName": "...", "Definition": "..." },
  ...
]
```

Same naming validation rules apply to `OutcomeName` (max 50 characters, no spaces/underscores/dashes, forbidden prefixes and words).

### Q4 — ICM Team

Ask: **"What is the ICM team for these outcomes?"** (e.g., `IDEAs\Pharos+UDM`, `IDEAS\UDPSharedPool`)

---

### Outcome Count Calculation

Calculate the total `{count}` to pass to `yarn next-outcomeId`:

| Outcome Type | Count per Entity |
|---|---|
| `UserActive` | 7 |
| `Engaged` | 2 |
| `UserLifeCycle` | 36 |
| `featureAction` | 6 per action type selected |
| `Custom` | as provided by user |

**Total = sum over all (entity × outcome type) combinations**

> Example: 2 entities × (UserActive + UserLifeCycle) = 2 × (7 + 36) = **86**

---

## Step 1: Environment Setup

**Ask the user for their PLSInterfaces repo root path** before running any commands.

**Step 1.1 — Add PLSInterfaces to VS Code workspace:**
- `File` → `Add Folder to Workspace...` → select `{PLSInterfacesRepoPath}`

**Step 1.2 — Checkout master:**

```bash
cd {PLSInterfacesRepoPath}
git checkout master
```

**Step 1.3 — Fetch latest:**

```bash
git fetch origin
```

**Step 1.4 — Pull latest:**

```bash
git pull origin master
```

**Step 1.5 — Initialize the project:**

```bash
cd {PLSInterfacesRepoPath}\sources\dev
"c`nn" | pwsh -Command "Set-Location '{PLSInterfacesRepoPath}\sources\dev'; .\init.ps1"
```

**Step 1.6 — Setup UDMContracts:**

```bash
cd {PLSInterfacesRepoPath}\sources\dev\UDMContracts
.\setup.ps1
```

**Step 1.7 — Upgrade datacontracts package:**

```bash
cd {PLSInterfacesRepoPath}\sources\dev\UDMContracts
yarn upgrade @labs/datacontracts@latest
```

**Step 1.8 — Compile:**
```bash
cd {PLSInterfacesRepoPath}\sources\dev\UDMContracts
yarn compile
```

- `package.json` and `yarn.lock` changes committed in local PLSInterfaces repo

---

## Step 2: Register Outcomes in the Catalog

**Repository:** PLSInterfaces

### Step 2.1 — Generate Outcome IDs

```bash
cd {PLSInterfacesRepoPath}\sources\dev\UDMContracts; yarn next-outcomeId {count}
```

This outputs the next available Outcome IDs to use.

### Step 2.2 — Add Registration Code

For each entity from Q1, modify the corresponding file at:
`{PLSInterfacesRepoPath}\sources\dev\UDMContracts\src\outcomes\registrations\{EntityFile}.ts`

> **If the entity file doesn't exist**, create it:
> 1. Use the correct helper from [outcome-profile-helpers.ts](https://o365exchange.visualstudio.com/O365%20Core/_git/PLSInterfaces?path=/sources/dev/UDMContracts/src/tools/Helper/outcome-helper/outcome-profile-helpers.ts)
> 2. Add the new file import in [index.ts](https://o365exchange.visualstudio.com/O365%20Core/_git/PLSInterfaces?path=/sources/dev/UDMContracts/src/outcomes/index.ts)

Add one `registerOutcome()` call per outcome. Each outcome must use a **unique, sequential ID** from Step 2.1 — never reuse the same ID.

```typescript
// File: {EntityFile}.ts  (e.g., IDEAsCommercialUserProfile.ts)
import { ideas{Entity}ProfileHelper } from "../../tools/Helper/outcome-helper/outcome-profile-helpers";

const { registerOutcome } = ideas{Entity}ProfileHelper;

registerOutcome(
    {OutcomeId},          // Unique sequential ID from Step 1.1
    "{OutcomeName}",      // Outcome Name (see Appendix for patterns)
    "{Definition}",       // Definition (see Appendix for templates)
    "{OutcomeName}",      // FormalName — same as OutcomeName
    "{IcMService}\\{IcMTeam}"  // ICM Team from Q4
);
```

> See [Appendix: Outcome Name & Definition Patterns](#appendix-outcome-name--definition-patterns) for the full list of names and definitions per outcome type.

### Step 2.3 — Sync Outcomes

```bash
yarn sync-outcomes
```

Verify the new outcome appears in `IDEAsOutcomeCatalog.csv`:
`/sources/dev/UDMContracts/src/outcomes/outputs/IDEAsOutcomeCatalog.csv`

### Step 2.4 — Validate

```bash
yarn validate
```

Fix any violations before proceeding.

### Step 2.5 — Create PR

Follow the **azure-devops** skill to create the PR.

> Read `.github/skills/azure-devops/SKILL.md` and `docs/pull_request_template.md` before creating the PR.

**IMPORTANT:** The `create-pr` command must run from the **PLSInterfaces** repo (not NitroUMDP), because it uses `git` to detect the current repo context:

```bash
cd {PLSInterfacesRepoPath}
npx -y bun {NitroUMDPRepoPath}/.github/skills/telemetry/helix.ts create-pr --title "Register outcomes for {Name}" --description-file pr-desc.md
```

**PR must include these files:**
- Registration file(s) from Step 2.2
- Updated `IDEAsOutcomeCatalog.csv` from Step 2.3
- `package.json` / `yarn.lock` (from Step 1)

### Step 2.6 — Wait or Continue

Ask the user:

> "The PR has been created. Would you like to:
>
> **A) Wait for PR to be checked in** — I'll monitor the status and proceed once merged.
>
> **B) Continue to set up the Outcome pipeline now** — We can start building the pipeline config while the PR is pending. **Note:** It's best to get the PR checked in quickly, otherwise the Outcome IDs may conflict if someone else registers outcomes at the same time."

**If user chooses A (wait):**

Poll the PR status. Run this single command each time (do NOT use a `while` loop — the agent must see the output between checks):

```bash
az repos pr show --id {PR_ID} --org https://o365exchange.visualstudio.com --query status -o tsv
```

- If output is `active` → inform the user the PR is still pending review, ask if they want to check again or switch to option B
- If output is `completed` → PR is merged, proceed to Outcome pipeline creation
- If output is `abandoned` → PR was abandoned, ask user how to proceed

**If user chooses B (continue):**

Proceed to Outcome pipeline creation immediately. Remind the user to get the registration PR checked in as soon as possible to avoid Outcome ID conflicts.

---

## Appendix: Outcome Name & Definition Patterns

Replace `{Name}` with the dataset/product name from Q3a.

---

### UserActive (7 outcomes)

1. `DailyActive{Name}`
   > A user is in the state 'DailyActive' if and only if the following condition is met: The user has performed at least one intentional action during a specific daily time window. Example: if John logs in and posts a comment on a forum during the specified daily time window then he is considered a 'DailyActive' user. However if Sarah only logs in but does not perform any intentional actions during the daily time window then she is not a 'DailyActive' user.

2. `MTDActive{Name}`
   > A user is in the state 'MTDActive' if and only if the following condition is met: The user has performed at least one intentional action during a given month-to-date time window. Example: if John has performed an intentional action such as posting a comment or liking a post within given month-to-date time range then he is considered an 'MTDActive' user. However if Sarah has not performed any intentional actions in the given month-to-date time range then she is not an 'MTDActive' user.

3. `ActiveInLast7Days{Name}`
   > A user is in the state 'ActiveInLast7Days' if and only if the following condition is met: The user has performed at least one intentional action during a given RL7 time window. Example: if John has performed an intentional action such as posting a comment or liking a post within the last 7 days then he is considered an 'ActiveInLast7Days' user. However if Sarah has not performed any intentional actions in the last 7 days then she is not an 'ActiveInLast7Days' user.

4. `ActiveInLast28Days{Name}`
   > A user is in the state 'ActiveInLast28Days' if and only if the following condition is met: The user has performed at least one intentional action during a given RL28 time window. Example: if John has performed an intentional action such as posting a comment or liking a post within the last 28 days then he is considered an 'ActiveInLast28Days' user. However if Sarah has not performed any intentional actions in the last 28 days then she is not an 'ActiveInLast28Days' user.

5. `ActiveInLast30Days{Name}`
   > A user is in the state 'ActiveInLast30Days' if and only if the following condition is met: The user has performed at least one intentional action during a given RL30 time window. Example: if John has performed an intentional action such as posting a comment or liking a post within the last 30 days then he is considered an 'ActiveInLast30Days' user. However if Sarah has not performed any intentional actions in the last 30 days then she is not an 'ActiveInLast30Days' user.

6. `ActiveInLast90Days{Name}`
   > A user is in the state 'ActiveInLast90Days' if and only if the following condition is met: The user has performed at least one intentional action during a given RL90 time window. Example: if John has performed an intentional action such as posting a comment or liking a post within the last 90 days then he is considered an 'ActiveInLast90Days' user. However if Sarah has not performed any intentional actions in the last 90 days then she is not an 'ActiveInLast90Days' user.

7. `ActiveInLast180Days{Name}`
   > A user is in the state 'ActiveInLast180Days' if and only if the following condition is met: The user has performed at least one intentional action during a given RL180 time window. Example: if John has performed an intentional action such as posting a comment or liking a post within the last 180 days then he is considered an 'ActiveInLast180Days' user. However if Sarah has not performed any intentional actions in the last 180 days then she is not an 'ActiveInLast180Days' user.

---

### Engaged (2 outcomes)

1. `EngagedInLast7Days{Name}`
   > A user is in the state 'EngagedInLast7Days' if and only if the following condition is met: The user is active user and has performed intentional actions at least 7 times during a given RL7 time window.

2. `EngagedInLast28Days{Name}`
   > A user is in the state 'EngagedInLast28Days' if and only if the following condition is met: The user is active user and has performed intentional actions at least 28 times during a given RL28 time window.

---

### UserLifeCycle (36 outcomes)

Name pattern: `{State}{Window}{Name}` for **6 states × 6 windows**.

| State | Windows |
|---|---|
| `Returning` | `Daily`, `InLast7Days`, `InLast28Days`, `InLast30Days`, `InLast90Days`, `InLast180Days` |
| `New` | same 6 |
| `Resurrected` | same 6 |
| `Lapsed` | same 6 |
| `Churned` | same 6 |
| `RetainedNew` | same 6 |

**Window phrase mapping** (used in definitions):

| Window | Phrase in definition |
|---|---|
| `Daily` | `daily time window` |
| `InLast7Days` | `RL7 time window` |
| `InLast28Days` | `RL28 time window` |
| `InLast30Days` | `RL30 time window` |
| `InLast90Days` | `RL90 time window` |
| `InLast180Days` | `RL180 time window` |

**Definition templates** — substitute `{Window}` (e.g., `Daily`), `{windowPhrase}` (e.g., `daily time window`), and `{Name}`:

**`Returning{Window}{Name}`:**
```
A user is in the state 'Returning{Window}' if and only if all of the following conditions are met: (1) The user has performed at least one intentional action during the current {windowPhrase}. (2) The user has performed at least one intentional action during the adjacent previous {windowPhrase}. Example: if John has posted a comment (an intentional action) within both the current and adjacent previous {windowPhrase}s then he is considered a 'Returning{Window}' user. Conversely if Sarah has only posted a comment within the current {windowPhrase} but not in the adjacent previous one then she is not a 'Returning{Window}' user.
```

**`New{Window}{Name}`:**
```
A user is in the state 'New{Window}' if and only if all of the following conditions are met: (1) The user has performed at least one intentional action during the current {windowPhrase}. (2) The user has not performed any intentional action before the current {windowPhrase}. Example: if John has posted a comment (an intentional action) within the current {windowPhrase} and has not performed any intentional action before the current {windowPhrase} then he is considered a 'New{Window}' user. Conversely if Sarah has posted a comment before the current {windowPhrase} then she is not a 'New{Window}' user.
```

**`Resurrected{Window}{Name}`:**
```
A user is in the state 'Resurrected{Window}' if and only if all of the following conditions are met: (1) The user has performed at least one intentional action during the current {windowPhrase}. (2) The user has not performed any intentional action during the adjacent previous {windowPhrase}. (3) The user has performed at least one intentional action before the adjacent previous {windowPhrase}. Example: if John has posted a comment (an intentional action) within the current {windowPhrase} and before the adjacent previous {windowPhrase} but not performed any intentional action within the adjacent previous {windowPhrase} then he is considered a 'Resurrected{Window}' user. Conversely if Sarah has posted a comment within the adjacent previous {windowPhrase} then she is not a 'Resurrected{Window}' user.
```

**`Lapsed{Window}{Name}`:**
```
A user is in the state 'Lapsed{Window}' if and only if all of the following conditions are met: (1) The user has not performed any intentional action during the current {windowPhrase}. (2) The user has performed at least one intentional action during the adjacent previous {windowPhrase}. Example: if John has posted a comment (an intentional action) within the adjacent previous {windowPhrase} and has not performed any intentional action within the current {windowPhrase} then he is considered a 'Lapsed{Window}' user. Conversely if Sarah has posted a comment within current {windowPhrase} then she is not a 'Lapsed{Window}' user.
```

**`Churned{Window}{Name}`:**
```
A user is in the state 'Churned{Window}' if and only if all of the following conditions are met: (1) The user has not performed any intentional action during the current {windowPhrase}. (2) The user has not performed any intentional action during the adjacent previous {windowPhrase}. (3) The user has performed at least one intentional action before the adjacent previous {windowPhrase}. Example: if John has not performed any intentional action within both the current and the adjacent previous {windowPhrase}s and has posted a comment (an intentional action) before the adjacent previous {windowPhrase} then he is considered a 'Churned{Window}' user. Conversely if Sarah has posted a comment within the current or the adjacent previous {windowPhrase} then she is not a 'Churned{Window}' user.
```

**`RetainedNew{Window}{Name}`:**
```
A user is in the state 'RetainedNew{Window}' if and only if all of the following conditions are met: (1) The user is new user during the previous {windowPhrase}. (2) The user is active during the current {windowPhrase}.
```

---

### featureAction (6 per action type)

Name pattern: `{ActionType}{Window}{Name}` — e.g., `IsSeenInLast28DaysM365Copilot`

**Window mapping:**

| Window suffix (name) | RLName (in definition state) | windowClause | windowExample |
|---|---|---|---|
| `Daily` | `Daily` | `during a specific daily time window` | `during the specified daily time window` |
| `InLast7Days` | `RL7` | `during a given RL7 time window` | `within the last 7 days` |
| `InLast28Days` | `RL28` | `during a given RL28 time window` | `within the last 28 days` |
| `InLast30Days` | `RL30` | `during a given RL30 time window` | `within the last 30 days` |
| `InLast90Days` | `RL90` | `during a given RL90 time window` | `within the last 90 days` |
| `InLast180Days` | `RL180` | `during a given RL180 time window` | `within the last 180 days` |

**Definition templates** — substitute `{ActionType}`, `{RLName}`, `{windowClause}`, `{windowExample}`, and `{Name}`:

**`IsSeen{Window}{Name}`:**
```
A user is in the state 'IsSeen{RLName}' if and only if the following condition is met: There is at least one action where the FeatureActionType is 'IsSeen' {windowClause}. Example: if John logs in and the target intelligence feature is rendered and surfaced to him {windowExample} then he is considered an 'IsSeen{RLName}' user. Conversely if Sarah only logs in but there are no actions where the FeatureActionType is 'IsSeen' {windowExample} then she is not an 'IsSeen{RLName}' user.
```

**`IsKept{Window}{Name}`:**
```
A user is in the state 'IsKept{RLName}' if and only if the following condition is met: The user has performed at least one action where the FeatureActionType is 'IsKept' {windowClause}. Example: if John logs in and performs an action indicating that he has accepted a suggestion from the intelligence feature {windowExample} then he is considered an 'IsKept{RLName}' user. Conversely if Sarah only logs in but does not do any actions where the FeatureActionType is 'IsKept' {windowExample} then she is not an 'IsKept{RLName}' user.
```

**`IsPostKept{Window}{Name}`:**
```
A user is in the state 'IsPostKept{RLName}' if and only if the following condition is met: The user has performed at least one action where the FeatureActionType is 'IsPostKept' {windowClause}. Example: if John sent a prompt when trying Outlook Copilot (IsTried) to help draft an email and then accepted the copilot generated draft (IsKept). After this John click to send out the Copilot drafted emails (IsPostKept) {windowExample} then he is considered an 'IsPostKept{RLName}' user. Conversely if Sarah only logs in but does not do any actions where the FeatureActionType is 'IsPostKept' {windowExample} then she is not an 'IsPostKept{RLName}' user.
```

**`IsRejected{Window}{Name}`:**
```
A user is in the state 'IsRejected{RLName}' if and only if the following condition is met: There is at least one action where the FeatureActionType is 'IsRejected' {windowClause}. Example: if John logs in and performs a reject response from Copilot {windowExample} then he is considered an 'IsRejected{RLName}' user. Conversely if Sarah only logs in but does not do any actions where the FeatureActionType is 'IsRejected' {windowExample} then she is not an 'IsRejected{RLName}' user.
```

**Custom action type `{CustomAction}{Window}{Name}`:**

Follow the same pattern. Use the most semantically appropriate definition template above as a base, substituting the custom `FeatureActionType` name.
