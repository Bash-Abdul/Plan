# Reminder scheduling

A reminder belongs to an account and points to an owned task, event, habit or routine. The source type and ID are fixed after creation. The owner can create up to five reminders per activity and choose an offset of up to seven days or an explicit local time. Explicit recurring reminders select one occurrence. Relative reminders follow subsequent schedule changes. A timezone change moves floating activity times when the worker resolves them again. Explicit times store an instant in the account's timezone at creation.

An untimed scheduled item uses 09:00 in the account timezone. Timezone gaps and folds in explicit timestamps are rejected. Generated schedules use compatible DST resolution and timed Calendar events keep their event timezone. Reminders are resolved up to 30 days ahead, with the next occurrences queued within a short rolling window. A due delivery is eligible for five additional minutes. Completed, skipped, removed or rescheduled records are rechecked before handling. Hiding a module disables delivery and retains its reminder records. The visibility timestamp prevents overdue delivery after reactivation.

```mermaid
sequenceDiagram
    participant Owner
    participant ReminderService
    participant PG as PostgreSQL
    participant Worker
    Owner->>ReminderService: Create or change reminder
    ReminderService->>PG: Validate owner, save reminder and enqueue in one transaction
    Owner->>PG: Update source schedule or cancel reminder
    Worker->>PG: Reconcile the current definition
    Worker->>PG: Recheck source before delivery and cancel obsolete jobs
```
