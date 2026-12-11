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
