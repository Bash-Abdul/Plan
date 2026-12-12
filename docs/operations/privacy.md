# Technical data inventory and retention

Dayfold stores account identity and session records through Better Auth, workspace settings and owner-scoped planner records in PostgreSQL. Notebook documents may contain personal content, Money contains obligations and payment history, and Fitness and Self-care may contain health-related notes or measurements. Assistance uses projections, consent and delivery status. It stores inbox history, occurrence keys, delivery outcomes and device subscriptions. Transport payloads contain opaque job references. Device credentials stay in the database.

The Profile JSON export includes settings, planner records, recurrence and completion history, and notifications within its size limits. It omits password hashes, session tokens, device keys, queue jobs and provider ledgers. The API returns the export directly and the browser releases the temporary download URL. The user's downloaded copy remains on their device.

| Data | Current behaviour and operational policy |
| --- | --- |
| Canonical planner records and inbox history | Retained for the account until a relevant user deletion. Workspace visibility preserves records and history. |
| Assistance dispatches | An expiry closes the delivery window. Delivery ledgers follow account deletion. Operational ageing beyond account deletion still requires an approved retention job. |
| Webhook ledger | Stores opaque IDs, status and timestamps for reconciliation. Deletion removes rows that can be linked to the account at that time. Late or unmatched rows may survive. Propose a 90-day ledger window, pending reconciliation and unsubscribe impact review. |
| Queue | Queue retention defaults to seven days with bounded retries and a dead-letter queue. The operator reviews aged failures without replaying externally accepted work. |
| Push devices | Expired registrations are excluded from delivery and cleaned during registration. Permanent delivery failures remove the affected device. Sign-out and account deletion attempt cleanup. |
| Logs | Keep redacted operational metadata. Propose 30 days for ordinary logs and a separate restricted incident record when needed. The chosen log host controls actual retention. |
| Backups | An account may persist in restricted recovery copies until backup rotation. Propose 14 days of encrypted daily backups plus the approved managed recovery window. [Backup policy](database.md) |

Account deletion removes the live account and sessions, planner records, dispatches, devices, and owner-linked inactive jobs. Active jobs revalidate before sending. Provider-accepted sends and late callbacks follow separate provider controls. Recovery from an older backup requires review of intervening deletions and delivery state before opening traffic.
