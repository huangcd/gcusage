# Troubleshooting Guide

## Common Issues

| Issue | Solution |
|-------|----------|
| "Only SELECT statements allowed" | Ensure no DML statements in query; check for trailing characters |
| "DB engine Error" | Verify SQL syntax; ClickHouse uses `=` not `==` for equality |
| "Element outside viewport" | Use `force: true` in click, or use JavaScript evaluate |
| Ace Editor not updating | Use `env.editor.setValue()` API instead of keyboard input |
| Tab not clickable | Use `page.evaluate()` with `document.querySelectorAll('[role="tab"]')` |

## HTTP API Errors

| Issue | Solution |
|-------|----------|
| **"CSRF session token is missing"** | Ensure both `X-CSRFToken` header and `Referer` header are present |
| **"Referrer header is missing"** | Add `Referer: https://dora-dashboards.core.microsoft.com/dora/sqllab/` header |
| **"Multiple rows were found when one or none was required"** | Use unique `sql_editor_id` for each query (e.g., `random.randint(10000, 99999)`) |
| **HTTP 401/403 errors** | Session cookie expired (~4 hours); re-extract credentials via Playwright |
| **Agile data returns 0 rows** | Agile table may lag ~20 hours behind Fast Pipeline; use `max(process_date)` subquery |

## Data Availability Notes

| Pipeline | Latency | Data Freshness |
|----------|---------|----------------|
| **Fast Pipeline** | ~1 hour | Near real-time |
| **Agile (NRT Pulse)** | ~20 hours | May lag significantly |

**Tip:** When comparing, always align time ranges using subqueries:
```sql
WHERE process_date >= (SELECT max(process_date) - INTERVAL 12 HOUR FROM OFD.UDP_RL24HAgentMetric_V4_mt)
  AND process_date <= (SELECT max(process_date) FROM OFD.UDP_RL24HAgentMetric_V4_mt)
```

## Credential Expiration

- Session cookies expire in **~4 hours**
- If HTTP calls return `401` or `403`, re-extract credentials via Playwright using the credential extraction code
