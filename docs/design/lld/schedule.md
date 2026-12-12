# Unified scheduling

`GET /schedule?from=…&to=…` reads an inclusive start and exclusive end in the account timezone. Ranges span at most 93 days. The service reads workspace visibility and calls the canonical domain services. Each source is bounded independently. The response flags truncation and caps the combined result at 1,200 entries.

An item includes a stable source and occurrence reference, activity kind, date range, optional local time and instants, state, and planner destination. Date-only items carry null times. A task with a distinct deadline contributes a separate milestone. A task scheduled on its deadline has one item with a deadline label. The task projection expands recurring deadlines against a window shifted by each schedule version's deadline offset, then applies the matching occurrence state in a batch.

Calendar displays the projection in its grid and Day views. Its URL-scoped domain filters act on the enabled-domain projection. Today supplements its existing schedule with payments, deadlines, scheduled shopping, reviews and commitments. Calendar task completion uses the owning task endpoint, including the dated occurrence endpoint for recurring tasks. Payments are expected until confirmed in Money. Selecting automatic payment describes the arrangement and does not create a transaction.

Notebook review scheduling has a dedicated authenticated patch endpoint. Review changes do not change the document revision. Changing the review date clears its completion. The projection reads title and review metadata without reading note content. Grocery shopping dates and note review dates are optional. Workspace hiding excludes projections and leaves records in their domain tables.

```mermaid
sequenceDiagram
    participant UI as Fitness form
    participant Fitness as Fitness API
    participant Database as Workout repository
    participant Calendar as Calendar projection
    UI->>Fitness: POST /fitness/plans
    Fitness->>Database: Save date, time and duration
    Fitness-->>UI: Canonical plan
    UI->>Calendar: Invalidate and fetch GET /schedule
    Calendar->>Fitness: Read bounded dated plans
    Fitness->>Database: Query plans with linked-log status
    Calendar-->>UI: Display the workout and its source link
```

```mermaid
sequenceDiagram
    participant UI as Calendar or Today
    participant Domain as Owning domain service
    participant Repository as Domain repository
    participant Worker as Reminder worker
    UI->>Domain: Save the new schedule
    Domain->>Repository: Update record or recurrence version
    Domain-->>UI: Confirm save
    UI->>UI: Invalidate schedule and dashboard queries
    Worker->>Domain: Validate pending reminder against current source
    Domain-->>Worker: Current schedule and eligibility
```
