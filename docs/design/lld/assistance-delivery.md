# Assistance delivery

The worker claims indexed due preferences in pages of 60 and enqueues account identifiers. Evaluation computes read-only candidates from scheduling and domain services. Each candidate has owner, policy key, local occurrence date, channel eligibility, expiry, and an existing application route. A scan commits inbox notices and provider reservations with its queue writes. Successful reservation keys prevent retries and later scans from creating a second delivery for the same account, channel and policy. The channel worker reads current preferences and source state before contacting its provider.

```mermaid
sequenceDiagram
  participant W as Worker
  participant A as Assistance service
  participant D as Domain services
  participant P as Persistence and queue
  participant E as Email transport
  W->>A: Evaluate an eligible account
  A->>D: Read canonical schedule and account data
  A->>A: Calculate local briefing period and eligible policies
  A->>P: Save inbox notice and reserve eligible email
  W->>A: Deliver reserved email
  A->>D: Revalidate consent, sources and timing
  A->>E: Send aggregate copy with dispatch idempotency key
```

Briefing identifiers include a local reporting period. Daily report windows end at local midnight. Weekly reports use the last complete week based on the account’s first day and include the next seven days. Monthly reports use the preceding local calendar month and run on the first. Empty reports are suppressed. React Email renders deterministic counts and generic calls to action. Planner mail requires separate consent and a verified address. The link to Notifications settings provides unsubscribe alongside controls for each briefing schedule. Account security mail follows its original path. Manual reminder email keeps its original channel policy and delivery ledger.

Today insights use the same candidate evaluation with a bounded, ranked result. Opening a link delegates edits and completion to its owning planner workflow. Insight reads do not write state. Domain writes invalidate the account’s insights query so a completed action drops out of the list.

```mermaid
sequenceDiagram
  participant U as User
  participant T as Tasks API
  participant W as Worker
  participant A as Assistance service
  U->>T: Create task with a deadline
  T->>T: Persist canonical task
  W->>A: Reconcile indexed eligible accounts
  A->>T: Read approaching deadlines
  A->>A: Reserve eligible policy for each enabled channel
```

```mermaid
sequenceDiagram
  participant W as Worker
  participant A as Assistance service
  participant M as Money service
  participant P as Dispatch repository
  W->>A: Evaluate account
  A->>M: Read expected and confirmed payments
  M-->>A: Return unresolved bills in the bounded window
  A->>A: Group unpaid overdue periods by source set
  A->>P: Reserve relevant notice
  W->>A: Dispatch reserved notice
  A->>M: Recheck current payment state
  A->>P: Finish obsolete reservation without sending
```

```mermaid
sequenceDiagram
  participant W as Restarted worker
  participant Q as Queue and eligibility index
  participant A as Assistance service
  W->>Q: Start worker and enqueue reconciliation
  Q-->>A: Provide pending jobs and bounded due-account batch
  A->>A: Apply current eligibility, quiet hours and policy expiry
  A->>Q: Reserve fresh deliveries and acknowledge work
```

## Stage 5A scheduling and outcomes

Timed event, workout and task-deadline mutations enqueue a debounced evaluation in their transaction when the owner has applicable assistance enabled. Evaluation schedules an exact wake-up for the next time-sensitive candidate within 15 minutes. Bounded periodic reconciliation remains the recovery path. Appointments and workouts use a fixed 30-minute policy lead. Quiet hours can defer delivery and may outlast a candidate’s expiry.

Automatic email captures accepted provider IDs and reconciles callbacks through the shared ledger. Private aggregate briefings remain the default. Detailed briefings require consent and use a bounded allowlist. Appointment and workout notices use in-app and opted-in push; automatic email currently covers briefings, payments and deadlines.
