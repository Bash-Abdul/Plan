# Background processing

`JobQueue` owns pg-boss startup, durable delayed enqueue, validation and shutdown. Nest HTTP and worker application contexts run independently. The worker registers three queues for sweep, reminder delivery and email delivery. The UTC reconciliation schedule runs once per minute with a startup sweep. The job payload contains only a delivery UUID, or an empty object for reconciliation. pg-boss uses its own schema and manages its migrations. Application tables remain Prisma-migrated.

Two consumers per delivery queue by default, adjustable through `WORKER_CONCURRENCY`. One local sweep runs at a time. Delivery jobs expire an attempt after 60 seconds and retry up to four times with backoff. Exhausted jobs go to the failure queue. Queue logs carry job IDs and safe failure classifications. Inspect state through the pg-boss administration interface or a privileged PostgreSQL session. Avoid exporting raw payloads from operational tooling.

```mermaid
sequenceDiagram
    participant API
    participant PG as PostgreSQL
    participant Worker
    API->>PG: Commit delivery row and delayed pg-boss job
    Worker->>PG: Claim due job
    Worker->>PG: Reload source and apply eligibility rules
    alt Recoverable failure
        Worker-->>PG: Fail attempt and retry with backoff
    else Eligible
        Worker->>PG: Commit effects and acknowledge
    else Obsolete
        Worker->>PG: Mark cancelled and acknowledge
    end
```
