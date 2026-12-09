# ADR 0001 — Mandatory domain repositories

Accepted for Stage 3B. Controllers call application services. Services decide business rules, ownership and transaction boundaries. Domain repositories own Prisma access, relational queries and mapping. The database lifecycle, auth adapter and readiness probe remain infrastructure.

For Stage 2, direct Prisma access in the users service reduced initial ceremony. Moving those queries into one users repository now gives the application a clear boundary for independent domai# Dayfold — Stage 3C: Communication and Asynchronous Infrastructure

Stages 1, 2, 3A and 3B have been reviewed.

Proceed with Stage 3C. Prioritise shipping a reliable product quickly while maintaining the established engineering conventions.

## 1. Initial assessment

Read AGENTS.md, the architecture documents, HLD, LLD, ADRs and completed stage reports.

Inspect the existing authentication, transaction context, domain repositories, recurrence implementation, account preferences and frontend infrastructure.

Preserve the mandatory Controller → Service → Repository → Database architecture.

Application services must not execute Prisma queries, raw SQL or direct database operations.

Update AGENTS.md to authorise Stage 3C.

Record existing Stage 3B limitations. Address occurrence-specific recurring task checklist state and inaccurate progress caused by truncated result sets before release. Keep these corrections focused and independently tested.

## 2. Implementation milestones

Implement Stage 3C through the following sequential milestones:

- 3C.1: Background processing infrastructure.
- 3C.2: Email infrastructure and account security.
- 3C.3: Reminder scheduling.
- 3C.4: Persistent notifications and frontend integration.
- 3C.5: Webhooks and rate-limiting improvements.

Proceed without waiting for approval on routine reversible decisions.

Surface significant product, security and architectural trade-offs before implementing them.

## 3. Background processing

Use pg-boss as the initial durable job queue, subject to compatibility verification with the existing Node.js and PostgreSQL versions.

Keep PostgreSQL as the primary infrastructure dependency.

Establish a separate NestJS worker entry point within the existing backend workspace.

The API and worker must be independently runnable and deployable.

Implement:

- Queue lifecycle management.
- Typed job payloads.
- Runtime job payload validation.
- Job producers and consumers.
- Scheduled and delayed execution.
- Bounded retries and backoff.
- Idempotent processing.
- Failed-job handling and operational visibility.
- Configurable concurrency.
- Graceful shutdown.
- Structured job logging and correlation identifiers.

Avoid placing unnecessary sensitive information in job payloads or logs.

Do not assume exactly-once job execution.

Document delivery guarantees and duplicate-processing risks.

Ensure database state changes and associated job creation cannot silently diverge. Evaluate transactional enqueueing and a transactional outbox where necessary. Select the simplest reliable mechanism compatible with the existing transaction architecture.

Do not introduce Redis, Kafka, RabbitMQ or microservices.

## 4. Email infrastructure

Integrate Resend behind a focused email provider abstraction.

Use React Email for templates if compatible with the existing backend build.

Support:

- Email verification.
- Verification email resend.
- Password recovery.
- Password reset.
- Planner reminder emails.
- Essential account-security notifications where justified.

Integrate account-security flows using Better Auth's supported mechanisms.

Do not implement a competing authentication or token-generation system.

Use background processing for appropriate email delivery operations.

Protect verification and reset tokens from logging, unnecessary persistence and exposure.

Ensure password recovery responses do not disclose whether an email address belongs to an account.

Apply appropriate expiration, resend cooldowns and rate limits.

Define and document the policy for unverified accounts.

Provide a safe development and testing email provider that does not deliver messages to real users.

Validate email configuration at startup.

Do not send real emails during automated tests.

Implement corresponding frontend account-security screens with the existing visual identity.

## 5. Reminder scheduling

Implement persistent reminders for supported Tasks, Calendar and Rules/routine records.

Define:

- Reminder ownership.
- Source record identity.
- Occurrence identity for recurring activities.
- Reminder timing.
- Enabled delivery channels.
- Delivery state.
- Cancellation and rescheduling behaviour.

Support reasonable reminder offsets and explicit reminder times where appropriate.

Respect date-only versus timed scheduling semantics and IANA timezones.

Define behaviour for daylight-saving transitions, past reminder times and overdue jobs.

Integrate reminder lifecycle operations with:

- Record creation.
- Schedule changes.
- Recurrence changes.
- Occurrence exceptions.
- Completion.
- Reopening.
- Deletion.
- Workspace module visibility.

A completed, deleted or superseded activity must not produce an obsolete reminder.

Workers must revalidate reminder eligibility before delivery.

Use bounded scheduling horizons for indefinitely recurring activities.

Ensure scheduling remains reliable across application restarts and temporary worker outages.

Avoid generating unlimited future jobs.

Document reminder reconciliation and recovery behaviour.

## 6. Notifications

Implement a persistent, account-owned notification inbox.

Support:

- Notification retrieval.
- Bounded pagination.
- Unread count.
- Mark as read.
- Mark all as read.
- Notification timestamps.
- Links to relevant source records.
- Appropriate handling of deleted or unavailable source records.

Separate reminder definitions, notification records and external delivery attempts.

Use stable identifiers and deduplication constraints where appropriate.

Implement notification preferences with clear channel controls.

Do not allow ordinary notification preferences to disable essential account-security communications.

Integrate the existing frontend notification control into a functional notification centre.

Use TanStack Query for notification retrieval, polling and cache invalidation.

Pause or reduce polling when appropriate, including when the application is not visible.

Do not introduce WebSockets.

Defer SSE unless a concrete requirement justifies immediate delivery.

## 7. Webhooks

Implement Resend delivery-event webhooks where supported.

Verify signatures using the provider's supported verification mechanism.

Handle duplicate, delayed and out-of-order webhook events.

Record relevant delivery, failure and bounce states.

Do not trust unverified webhook payloads.

Return successful acknowledgement only after the event has been durably accepted or processed as appropriate.

Avoid logging sensitive message contents or tokens.

Document webhook configuration and operational recovery.

## 8. Rate limiting

Review existing Better Auth rate limiting.

Introduce endpoint-specific NestJS rate-limiting policies where appropriate.

Cover:

- Authentication.
- Registration.
- Password recovery.
- Verification resend.
- Reminder creation.
- Notification operations.
- Ordinary authenticated reads and mutations.

Use appropriate account-based and IP-based policies.

Respect trusted proxy boundaries.

Do not blindly trust forwarded headers.

Return consistent 429 responses and Retry-After information where appropriate.

Avoid conflicting or unnecessarily duplicated authentication throttling.

Document the limitations of process-local rate limiting.

Establish the requirements for distributed production rate limiting before public deployment.

## 9. Architecture requirements

Maintain mandatory domain repositories.

Services own business rules, authorisation, orchestration and transaction boundaries.

Repositories own persistence and database query execution.

Infrastructure adapters own external provider integrations.

Workers invoke appropriate application services rather than bypassing business rules.

Reuse the existing transaction context where appropriate.

Avoid generic CRUD frameworks, speculative event buses and unnecessary abstractions.

Maintain strict TypeScript, runtime validation, safe logging, ownership constraints and account isolation.

Do not introduce browser-storage application persistence.

## 10. HLD, LLD and ADRs

Update the system HLD to include the API process, worker process, PostgreSQL-backed queue and email provider.

Create focused LLD documents for:

- Background processing.
- Email infrastructure.
- Reminder scheduling.
- Notifications.
- Webhook handling.
- Rate limiting.

Document significant decisions using ADRs.

Include relevant sequence diagrams for:

- Creating and scheduling a reminder.
- Updating or cancelling a scheduled reminder.
- Worker execution and retry.
- Email delivery and webhook processing.
- Password recovery.

Explain transaction boundaries, idempotency, failure modes and recovery.

Keep documentation concise and grounded in the implementation.

## 11. Verification

Add unit, integration and browser tests as appropriate.

Cover:

- Job scheduling and execution.
- Worker restart recovery.
- Duplicate job execution.
- Retry exhaustion.
- Transactional consistency.
- Reminder cancellation and rescheduling.
- Stale-job prevention.
- Recurring reminders.
- Timezone and DST behaviour.
- Notification ownership and read state.
- Email verification and password recovery.
- Token expiration and invalid tokens.
- Email provider failures.
- Webhook signature verification.
- Duplicate webhook events.
- Rate-limit enforcement.
- Account isolation.
- Existing Stage 3B regression coverage.

Use isolated PostgreSQL databases and safe email substitutes.

Run lint, formatting checks, type checks, builds, migrations and relevant tests.

Report actual verification results and explicitly identify unverified production behaviour.

## 12. Scope exclusions

Do not implement remaining Stage 4 domain backends, mobile push notifications, AI functionality, collaborative workspaces or unrelated frontend redesigns.

Do not introduce additional infrastructure without a concrete requirement.

## 13. Completion

Update README.md, AGENTS.md, PRODUCT.md, ARCHITECTURE.md and ROADMAP.md.

Create docs/STAGE-3C.md documenting:

- Completed milestones.
- Architecture and decisions.
- Database migrations.
- API endpoints.
- Worker startup and deployment.
- Email configuration.
- Reminder semantics.
- Delivery guarantees.
- Failure handling.
- Verification results.
- Outstanding production requirements.

Provide a concise engineering review and stop after Stage 3C.n tests and keeps persistence details out of business code. A generic CRUD repository would hide domain intent. A full Unit of Work would introduce more infrastructure than these operations need.

Repository methods execute service-selected transactions through the database provider. An async-scoped transaction context allows participating repositories to share one Prisma transaction without handing its client to services. Await all transaction work before returning. Nested calls join the outer transaction.
