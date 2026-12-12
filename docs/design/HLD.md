# Dayfold high-level design

The React client uses React Router and account-scoped, in-memory TanStack Query. The standalone NestJS modular monolith owns authenticated operations. Better Auth verifies sessions and the account precondition. PostgreSQL holds durable data.

Requests flow from a controller to a domain service, then through a domain repository to Prisma and PostgreSQL. Services choose transaction boundaries. Repositories participate through a shared async-scoped transaction. The auth adapter and health probe are database infrastructure. See [ADR 0001](../adr/0001-mandatory-domain-repositories.md).

Tasks and Calendar own their records. Rules owns commitments, habits, personal activities, routine schedules and completion. Self-care owns dated check-ins. Groceries owns shopping lists and meal plans. Fitness owns workout plans, independent logs, goals and measurements. Notebook owns notebooks and version-checked pages. Money owns transactions, bill definitions, paid snapshots and budgets. Calendar and Today read projections from owning services. Today is a read model and respects timezone and visible modules. It asks Groceries for meals, Fitness for scheduled workouts and complete plan counts, and Self-care for the selected day's check-in. Workouts and activities use the shared reminder system. Notebook and Money retain their detailed views in their own modules. No network calls occur between modules. Bound date ranges and collection sizes, scope database queries to the authenticated owner, preserve history, and dispatch planner notifications from the worker.

The API and independently deployable Nest worker share the application database. pg-boss persists delayed reminder and email jobs and serialises claiming. Resend receives outbound email and sends signed status webhooks to the API. Planner data stays within the owning domains. Reminder delivery checks those domains before sending and writes history to the account inbox. See [ADR 0003](../adr/0003-postgres-jobs-and-email.md).

The unified schedule service reads bounded ranges from each enabled domain. Calendar can filter the returned domains without changing workspace settings. Activity references identify the owning record and occurrence, and clients use the owning API for changes. A separate appointment time, task deadline, order date or payment state stays meaningful across views. See [ADR 0005](../adr/0005-unified-read-schedule.md).

```mermaid
flowchart LR
  Browser --> API[Nest API]
  API --> PG[(PostgreSQL planner and pg-boss)]
  PG --> Worker[Nest worker]
  Worker --> Resend
  Resend -->|Signed events| API
```

The assistance service reads canonical schedule and owner-domain summaries. It exposes transient insights for Today and uses existing worker infrastructure for scheduled, independently consented delivery channels. Each channel has an idempotent reservation keyed to the underlying policy occurrence.

Browser Web Push uses the assistance dispatch ledger and a dedicated transport. Devices belong to accounts. An encrypted opaque dispatch opens a canonical planner route only after an authenticated browser check. The persistent inbox and its existing polling remain independent.

## Proposed production boundary

Host immutable Vite artifacts with an SPA fallback. The browser loads them from the app origin and calls the API origin with credentials. Both origins use HTTPS under the same registrable domain. Trust only explicitly configured web origins. The API and worker connect directly to the same managed PostgreSQL instance over a private network with separate runtime grants. The queue shares the database with the application. The worker uses Resend and Web Push endpoints for delivery. Resend callbacks reach the API through the signed webhook route. Logs, health checks and managed metrics feed an operator dashboard. GitHub Actions verifies the artifact. An authorised operator handles release, backup and restore. [Proposed topology](../adr/0007-portable-production-topology.md) · [Operations](../operations/runbooks.md)

### Production sign-in

```mermaid
sequenceDiagram
  Browser->>Static host: Load login application over HTTPS
  Browser->>API: Credentialed sign-in from trusted origin
  API->>PostgreSQL: Better Auth verifies credentials and creates session
  API-->>Browser: Secure HttpOnly session cookie
```

### Authenticated API read

```mermaid
sequenceDiagram
  Browser->>Controller: Request with session and expected account
  Controller->>Better Auth: Validate session and account precondition
  Controller->>Service: Pass authenticated owner and validated inputs
  Service->>Repository: Read owned records
  Repository->>PostgreSQL: Parameterised owner-scoped query
  Controller-->>Browser: Domain response or correlated safe error
```

### Task write with assistance wake-up

```mermaid
sequenceDiagram
  Browser->>API: Create or update a task with a deadline
  API->>PostgreSQL: Begin transaction and persist owned task
  API->>PostgreSQL: Enqueue debounced evaluation when eligible
  PostgreSQL-->>API: Commit record and queue job together
  API-->>Browser: Return the task
```

### Automatic assistance

```mermaid
sequenceDiagram
  Worker->>PostgreSQL: Claim evaluation and read current planner projections
  Worker->>PostgreSQL: Persist inbox entry and reserve permitted dispatches
  Worker->>PostgreSQL: Claim channel job and recheck consent and expiry
  Worker->>Provider: Attempt approved channel delivery
  Worker->>PostgreSQL: Persist safe outcome
```

### Email failure and retry

```mermaid
sequenceDiagram
  Worker->>Resend: Send with stable idempotency key
  Resend-->>Worker: Transient failure
  Worker->>PostgreSQL: Leave job retryable with backoff
  Worker->>PostgreSQL: Recheck source and consent on retry
  Worker->>Resend: Retry with original idempotency key
  Resend->>API: Send signed status event
  API->>PostgreSQL: Idempotently reconcile delivery ledger
```

### Partial Web Push delivery

```mermaid
sequenceDiagram
  Worker->>Push endpoints: Attempt eligible devices
  Push endpoints-->>Worker: First accepted, second unavailable
  Worker->>PostgreSQL: Record the successful device receipt
  Worker->>PostgreSQL: On retry skip completed and removed devices
  Worker->>Push endpoints: Retry remaining active endpoint
```

### Account deletion with pending jobs

```mermaid
sequenceDiagram
  Browser->>API: Confirm deletion with current password
  API->>PostgreSQL: Lock account and remove pending jobs and owned data
  PostgreSQL-->>API: Commit cascading deletes
  API-->>Browser: Clear session and return completion
  Worker->>PostgreSQL: Recheck owner before delivery
  PostgreSQL-->>Worker: Owner removed, suppress pending send
```

### Worker recovery

```mermaid
sequenceDiagram
  Worker->>PostgreSQL: Resume receiver after restart
  Worker->>PostgreSQL: Claim ready work and reconcile missed candidates
  Worker->>PostgreSQL: Skip expired, resolved or already reserved work
  Worker->>Provider: Resume permitted, current deliveries
```

### Release and migration

```mermaid
sequenceDiagram
  CI->>Artifacts: Verify and build from one revision
  Operator->>PostgreSQL: Confirm recovery point and apply migrations and queue provisioning
  Operator->>API: Start revision and verify readiness
  Operator->>Worker: Start revision and verify queue health
  Operator->>Static host: Publish verified frontend
```

### Restore and reconciliation

```mermaid
sequenceDiagram
  Operator->>Backups: Select and validate recovery point
  Backups->>Isolated PostgreSQL: Restore and compare canonical records
  Operator->>Isolated worker: Use capture-only transport
  Isolated worker->>Isolated PostgreSQL: Reconcile age, source and queue state
  Operator->>Production ingress: Approve only after restore checks
```
