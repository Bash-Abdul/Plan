# Resend delivery webhooks

`POST /api/v1/webhooks/resend` uses a bounded raw JSON body and Resend's supported Svix signature verifier. Only the event ID, provider message ID, classified delivery status and event time are retained. Unknown signed types are acknowledged. Accepted delivery events deduplicate by the provider event ID and apply by timestamp. A transaction-level lock per provider message ID coordinates an early webhook with acceptance of the provider response. Events for messages without a matching planner delivery can be retained for reconciliation.

```mermaid
sequenceDiagram
    participant Worker
    participant Resend
    participant API
    participant PG as PostgreSQL
    Worker->>Resend: Send with stable idempotency key
    Resend-->>Worker: Provider message ID
    Worker->>PG: Record acceptance and replay any early event
    Resend->>API: Signed event and original body
    API->>API: Verify signature and validate fields
    API->>PG: Commit deduplicated delivery event
    API-->>Resend: Acknowledge
```

Set `RESEND_WEBHOOK_SECRET` and register the route with the verified sender. Alert on signature errors, provider failures and queue backlog. Retain only as much webhook history as operational requirements justify.
