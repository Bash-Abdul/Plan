# Stage 4B engineering review

## Baseline

The starting point was `e0ddfb4` on `test`. A root `npm ci` from the committed lockfile, Prisma generation, lint, API formatting, strict checks and workspace builds passed. All 12 migrations applied to a fresh PostgreSQL 18 test database. All 47 API tests and four Chromium workflows passed. The install reported 18 moderate development advisories. The production-only npm audit reported zero findings.

The baseline Calendar grid queried native events and scheduled tasks. Its Day view fetched further record types through Today and Money, with separate presentation rules. Tasks already allowed null schedule and deadline values. The unread count and mounted notification inbox each use 45-second polling with background polling disabled.

## Unified scheduling

Added an authenticated bounded `GET /schedule` projection and Calendar domain filters. Canonical tasks, obligations, events, habits, routines, commitments, workouts, shopping lists, meals, bills and note reviews provide dated entries. The new migration adds nullable shopping and review dates and the automatic payment designation. It applied and redeployed cleanly on the seeded baseline. That database retained four accounts, a care product, a routine step note and a financial source. The fresh-database API suite passed 48 tests, including recurring deadlines outside the start window, source isolation, completion and deletion. See [schedule design](design/lld/schedule.md) and [ADR 0005](adr/0005-unified-read-schedule.md).

The Calendar browser workflow verified the domain filter, projected workouts, editing, and persistence. The other three browser workflows passed in the same milestone run before a filter assertion was corrected to wait for router navigation. Lint, API formatting, strict checks and production builds passed.

## Assistance preferences

`GET /assistance/preferences` resolves an account-owned preference or the existing-account defaults. `PUT /assistance/preferences` validates the complete preference record. Settings are accessible under Notifications. Balanced is the default on first onboarding, with in-app assistance enabled and email and push off. An existing account without a preference row defaults off. The morning and evening defaults are 08:00 and 20:00. The weekly review defaults to Sunday at 18:00. A blank briefing time disables that briefing. Quiet hours require distinct start and end times.

Preference verification passed the 49-test API suite and the focused Chromium workflow. The browser changed the selected level, saved and reloaded it. API coverage verified invalid options, paired quiet hours, new onboarding defaults and cross-account isolation.

## Domain assistance

The worker reconciles active accounts in batches of 60 every five minutes. Indexed eligibility and row claims prevent multiple workers from queueing the same sweep. A normal scan makes the account ineligible for ten minutes. Quiet-hour deferral uses account-local time with compatible daylight-saving disambiguation. Evaluation reads bounded owner-domain data and stores only eligible inbox notices, with an account and policy key enforcing deduplication.

Policy windows include 30-minute scheduled alerts, a 24-hour or same-day task deadline alert, and seven-day and one-day payment alerts. Outstanding obligations are grouped by their unresolved source set. Contextual policies cover incomplete plans, missed workouts, meal planning, care routines and stock, habit consistency, overlap detection and account-currency budget thresholds. Manual overlap suppression compares already materialized matching-source reminders with the same occurrence and a five-minute due-time window. Application scans currently reconcile time-dependent changes periodically. The account inbox links expire when the source is unavailable or its module is hidden.

All 50 API tests passed at this milestone. The first run exhausted an existing test account’s write quota. The corrected test uses a fresh account and verified quiet hours, concurrent deduplication, completion, deleted sources and account isolation. PostgreSQL emitted a driver deprecation warning about parallel query calls on a transactional connection.

## Briefings and email

The fourth migration adds briefing lines to the owner inbox and a channel dispatch ledger. Workers generate morning, evening, weekly and monthly aggregates from canonical data. Daily availability ends at local midnight. The monthly report currently runs on the first and includes activity counts and exact per-currency totals in the authenticated inbox. The email version includes only counts. Optional email also covers deadlines and payment reminders. Email uses a verified address, evaluates current settings and records again before delivery, and sends aggregate counts or generic text. Notification settings provide unsubscribe and individual briefing schedules. Existing manual and account security email remain separate.

The focused 17-test API suite passed with the capture transport. The integration test verified module exclusion, one inbox row and one planner email after repeated scheduling and delivery calls, and omission of source titles from email. No external email was sent. See [assistance delivery design](design/lld/assistance-delivery.md).

## Today insights

The Today page shows up to five live attention items with links to their owning domain. The API recalculates account-scoped insights on read and relevant mutations refresh them. The focused API suite passed with ownership and resolution coverage. Chromium created an overdue task through the Today form, reloaded, then completed it and verified the insight disappeared.

## Web Push and configuration

Browser push uses an account-level switch plus explicit permission and registration on each device. The service worker carries an opaque dispatch ID, checks the signed-in account at display and click, and uses generic lock-screen copy. A failed owner or source check suppresses the app notification. The service worker uses browser-managed subscription state. Planner data remains in PostgreSQL. Sign-out closes app notices and removes the local subscription and its server record when reachable. Device keys and endpoints never appear in provider jobs or request logs.

The push and delivery-controls migrations add account-owned devices, receipts, care check-in and low-stock controls, and separate email choices for briefings, deadlines and payments. Active push devices are capped at ten per account. Permanent endpoint failures remove registrations, and per-device receipts avoid retrying known successes. See [Web Push lifecycle](design/lld/web-push.md) and [ADR 0006](adr/0006-deterministic-assistance-delivery.md).

## Behaviour and delivery boundaries

- Calendar and the additional Today schedule rows consume canonical projections. Today still uses its dashboard endpoint for some core summaries and completion data. Concurrent edits may briefly produce different read snapshots.
- The worker reconciles in bounded periodic batches. Active scans run through the existing queue, with quiet-hour deferral and per-policy expiry. Accepted provider traffic may outlive a last-moment change. Push display and click revalidate again.
- Daily and weekly briefings expire at the end of the reporting day. A monthly summary is available on the first of the next local month. Appointment alerts expire at the start time. Payment and deadline recovery follows the policy windows above.
- Date-relative rules use bounded history. Thresholds and standard lead times are policy defaults. Unchanged incidents are deduplicated by stable policy keys and overdue groups by source set. A changed source set may produce a fresh grouped notice. The manual overlap check covers materialized deliveries on an enabled manual channel.
- The email link opens authenticated notification settings for unsubscribe. Browser and email providers remain subject to permissions, verified addresses, connectivity, retry windows and external provider behaviour. An ambiguous provider acknowledgment can lead to a delivery retry.
- The existing account-scoped 45-second polling for unread count and the mounted inbox remains in place with background polling disabled. Focus and reconnect refetch use TanStack Query's existing defaults. Automatic alerts are optional, and security mail stays independent.

## Integrated verification

All 18 migrations applied to an empty PostgreSQL 18 database. Final upgrades also preserved counts on the seeded baseline, which held seven accounts, four care products, one routine step note and three Money rows with income sources. Payment snapshot and source preservation were exercised in the API fixtures.

A clean root `npm ci`, Prisma generation, lint, API formatting, strict TypeScript checks and workspace production builds passed. The dependency review reported zero production advisories and 18 moderate development advisories, matching the baseline count. All 57 tests passed across six suites, including DST boundaries, exact currency thresholds, near and separate manual reminder timing, quiet hours, cross-account isolation, briefings and no duplicated push delivery after a partial provider failure.

All four Chromium workflows passed across the regression run and focused retest. The focused run exercised Today insight creation, reload and resolution, then registered the actual service worker with simulated permission and subscription, registered the device through the API, and verified sign-out removed it. Initial headless runs kept native permission in its denied state, so the final run simulated permission alongside the provider.

A 223-record fixture across Tasks, Calendar, Fitness, Money and Groceries produced seven distinct deadline notices after work became due while the worker was offline. Forcing another scan and restarting again preserved the same seven notices. Each local latency sample used twenty sequential warm HTTP requests against the isolated API and database. The figures describe this fixture and host.

| Read route | Median | p95 |
| --- | ---: | ---: |
| Unified schedule for 38 days | 32.9 ms | 68.9 ms |
| Today insights | 36.9 ms | 54.0 ms |
| Unread notification count | 7.5 ms | 8.7 ms |

Live Resend delivery, vendor push delivery, operating-system notification behaviour and production load remain deployment checks. Local provider verification used captured email and simulated push responses.
