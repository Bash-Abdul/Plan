# Stage 3C engineering review

The Stage 3B baseline was pushed before Stage 3C work. It had synchronous planner APIs, no queue or delivery worker, no notification inbox, and no email verification or recovery flow. Recurring tasks shared checklist completion across dates and capped Today lists could undercount progress.

## Changes

- PostgreSQL-backed pg-boss runs in the API producer and an independent Nest worker. Payloads are validated, retries are bounded and job failures carry structured job IDs.
- Better Auth owns account verification and recovery. React Email renders templates. Resend provides production delivery, and the test transport captures messages without sending them. Account security messages use process-local delivery so tokens never enter durable planner jobs.
- Tasks, Calendar, habits and routines support configurable reminder offsets, explicit times, in-app and email channels, and cancellation. The worker revalidates ownership, source timing and completion, module visibility and current preferences before producing a notification or delivering email.
- The bell opens a persistent, account-scoped inbox with read status, unread count, pagination and links to planner records. Notification settings control reminder channels.
- Resend events use signed raw requests and a minimal deduplication ledger. Account- and socket-based limits cover the authenticated and authentication paths independently.
- Recurring task checklist completion is keyed by checklist item and occurrence date. Older shared checkmarks had no occurrence date and are left unattributed. Today counts single tasks separately from the visible list and withholds the aggregate when a bounded occurrence calculation is incomplete.

## Data and API

Migration `20261209040000_communications` adds dated task checklist completions, module visibility timestamps, channel preferences, reminders and scheduled deliveries, the notification inbox, email deliveries and the provider webhook ledger. Existing settings default to in-app reminders enabled and planner emails disabled. pg-boss manages its schema separately.

| Surface | API under `/api/v1` |
| --- | --- |
| Account security | Better Auth `/auth/send-verification-email`, `/auth/verify-email`, `/auth/request-password-reset`, `/auth/reset-password` |
| Reminder rules | `GET /reminders?source=…&sourceId=…`, `POST /reminders`, `PUT /reminders/:id`, `DELETE /reminders/:id` |
| Notifications | `GET /notifications`, `GET /notifications/unread`, `PUT /notifications/:id/read`, `PUT /notifications/read`, `GET|PUT /notifications/preferences` |
| Provider webhook | `POST /webhooks/resend` |
| Dated task checklist | `GET /tasks/:id/occurrences/:date/subtasks`, `PUT /tasks/:id/occurrences/:date/subtasks/:subtaskId/completion` |

## Deployment

Apply the application migrations with `npm run db:deploy`. Build with `npm run build`. Run the API and `npm run start:worker` as separate processes pointing at the same PostgreSQL database. The pg-boss startup role needs schema creation and migration privileges on first deployment. Use `WORKER_CONCURRENCY` for per-process delivery concurrency and monitor the failed queue, processing lag and worker startup logs.

Development uses `EMAIL_PROVIDER=capture`. Production sets `EMAIL_PROVIDER=resend`, `EMAIL_FROM` to a verified sender, `RESEND_API_KEY`, a trusted HTTPS `WEB_APP_ORIGIN` and `RESEND_WEBHOOK_SECRET` when delivery events are configured. Register the raw webhook route with Resend. A verified address is needed for planner email. Ordinary notification controls never change account security email eligibility.

## Delivery and recovery

The worker uses a rolling 30-day planning horizon, with a short queue window and minute reconciliation. Relative reminders follow schedule changes. Date-only activities default to 09:00 local time. An explicit reminder uses an instant derived from the account timezone, and a recurring explicit reminder selects a dated occurrence. DST gaps and folds in explicit times are rejected. Generated occurrences use the planner's compatible DST policy. Delivery attempts after the five-minute grace window are skipped. Re-enabling a module resumes future eligible reminders.

Enqueueing occurs in the same database transaction as the corresponding durable delivery changes. Processing is at least once. Inbox and email request deduplication use durable delivery IDs. A DB commit and external provider acceptance are separate events. Account security email can be interrupted by a process failure, so verification and recovery support rerequesting links. Operational recovery uses the pg-boss failure queue and safe diagnostics. Do not manually replay stale reminder jobs.

## Verification

- Clean install, lint, format check, strict type checks and the production build passed. npm reported 18 moderate dependency advisories.
- The migration applied to an empty PostgreSQL 18 database and to a seeded Stage 3B database. The upgrade preserved the saved task and its schedule. It also applied to the configured local development database and the worker completed its startup sweep in capture mode.
- 32 tests passed with isolated PostgreSQL and safe captured email. Coverage includes transaction rollback, delayed jobs, a reopened worker context, retries and exhaustion, rescheduling and cancellation, DST, inbox isolation and read state, request limits, verification, expired and reused reset links, and signed duplicate or out-of-order provider webhooks.
- Three Chromium workflows passed against the running API and a separate worker. A scheduled reminder arrived in the inbox and opened the source task. Browser coverage also includes recovery, onboarding, settings and account isolation, mobile-width layout, and Stage 3B planner workflows.

See the [architecture decision](adr/0003-postgres-jobs-and-email.md) and [high-level design](design/HLD.md) for sequence diagrams and detailed failure modes.

Live Resend delivery, production DNS and ingress, multi-replica throttling, high-volume reconciliation and production retention policies need deployment validation. Stage 3C stops before the remaining domain work.
