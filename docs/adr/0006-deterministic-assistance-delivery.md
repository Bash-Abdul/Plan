# ADR 0006 — Deterministic assistance and opt-in delivery

Accepted for Stage 4B. Compose deterministic decisions over the account's canonical planner data. Use an indexed reconciliation scan and the existing PostgreSQL queue and worker. Revalidate current source state and consent before provider calls. Keep account preferences, channel reservations and browser subscriptions in their owning repositories.

A reconciliation scan recovers work after downtime and avoids coupling every domain write to a new queue dependency. It adds a normal scheduling delay of up to roughly fifteen minutes under light load. Immediate domain events could reduce that delay, with extra charge for event definitions, fan-out, retry handling and changed-record coordination. The existing manual reminder path remains available for precise timing.

The inbox has one durable automatic policy key for each account. External channels have an independent reservation per account and policy key. Tooling can retry provider calls after ambiguous failures. Resend receives a stable dispatch idempotency key. Push records a receipt per device and groups OS notifications under one Dayfold tag. Neither provider transport guarantees exactly-once receipt.

Browser push is an explicit channel and device choice. An endpoint belongs to one account. Existing browser support is limited to exact Mozilla, Google and Apple browser push service hosts. Native SDKs and arbitrary endpoints would broaden both the integration and the outbound trust boundary. The generic notification payload, account-checked notification display and click, and same-origin navigation keep planner details in the authenticated application.
