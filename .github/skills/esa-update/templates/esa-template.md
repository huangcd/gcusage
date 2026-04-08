```markdown
# Id

*{Blackstone Eng will generate GUID and aka.ms link when submitted for review}*

# Registration

- **Team Name**: *{TBD if unknown}*
- **IcM Path**: *{TBD if unknown}*
- **Service Tree ID**: *{TBD if unknown}*

# Source Repositories

| Name | URL | Access Instructions | Notes |
| ---- | --- | ------------------- | ----- |
| *{Repo name - raw telemetry source, NOT pipelines. Use "Unknown" if not known}* | *{URL or Unknown}* | *{Access info}* | *{Notes}* |

# Reference Glossary

| Term | Definition |
|------|------------|
| *{Term Name}* | *{Definition}* |

# Telemetry to be Emitted

## Section 1: *{Feature Name}*

The Product team must emit the specified data to be supported by IDEAS Analytics. For further information regarding individual fields, data types and permitted values, please refer to the links provided under the Required Schemas column. Multiple schemas may be listed here, and required fields within each schema must be sent.

| Friendly Name (Id) | Source Repo | Event Type | Conditions | Required Schemas |
|-----|-------------|------------|------------|------------------|
| *{Unique event ID for SEG}* | *{Repo Name}* | *{Event Type}* | *{When to emit - conceptual user actions, not UX details}* | *{Link to Schema(s)}* |

### Filter Clauses for these Events

*Filter clauses are used to identify and filter the relevant events from the Event Sink. These typically include (but are not limited to):*

- `{EventName}` must be `{value}`
- `{Platform}` must be `{value}`
- *{Insert any other fields used for filtering events}*

### Additional Requirements for these Events

*Additional Requirements are conditions that must be met for events to be considered compliant with the ESA. These typically include (but are not limited to):*

- `{Attribute}` must be `{value}`
- `{Attribute}` must not be null
- *{Insert any other schema validation constraints}*

## Section 2: *{Repeat for each feature}*

# Event Sink

| Path | SLA | Start Date | Access Instructions |
| ---- | --- | ---------- | ------------------- |
| *{SS path or View}* | *{SLA requirement}* | *{Start Date}* | *{Access instructions}* |

# Privacy Considerations

- *{Primary or secondary copy}*
- *{1CS Assessment link}*
- *{GDPR/UTel exportability info if applicable}*

# Change Management Process

The *{Product Team}* team agrees to maintain the Event Schema to ensure there is no disruption to automated pipelines and communicate changes in advance.

| Teams | DL | Notes |
|-------|----|-------|
| IDEAS | udpsrcannc@microsoft.com | For planned changes impacting this agreement |
| *{Product Team}* | *{Team DL}* | IDEAS will use this to communicate issues/alerts |

# Escalation of Issues

IDEAS will follow the below severity model to escalate to the partner team's escalation channel using an IcM Ticket.

| Severity | Support (Phone Call) | Criteria |
| -------- | -------------------- | -------- |
| Sev 1 | 7 * 24 | WAU impact: > 5% <br/> Data latency > SLA (N+2 Hours) + 10 hours |
| Sev 2 | 7 * 24 | Default severity for data availability and correctness issues <br/> Data latency > SLA (N+2 Hours) |

# Stakeholders Sign-Off

| Team | Team Member | Sign-Off (Write Yes) | Date |
|------|-------------|----------------------|------|
| IDEAS - Onboarding Eng | | | |
| IDEAS - Acquisition + Onboarding PM | | | |
| IDEAS - Blackstone Eng | | | |
| *{Product Team}* | | | |


