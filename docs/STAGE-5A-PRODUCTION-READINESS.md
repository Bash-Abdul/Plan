# Stage 5A production readiness

## Baseline and risk assessment

The branch started at Stage 4B commit `99c1278`. A clean checkout passed root installation, Prisma generation, lint, formatting, strict type checking and production builds on Node 24.21.0. A fresh PostgreSQL 18 test database applied all 18 migrations. All 57 API tests passed across six suites with a traced deprecation run. npm reported zero production advisories and 18 moderate development advisories concentrated under Jest 30.5 and its transitive glob and minimatch dependencies. The audit suggested a Jest 30.4.2 downgrade. The release review below records the candidate audit.

One of four Chromium scenarios passed in the baseline run. The other three timed out waiting for session routing, a newly saved task, and workout completion. Record browser regressions independently from the passing API baseline. No PostgreSQL queued-query warning appeared in that run. An isolated transactional Money period read also completed without the warning.

| Risk | Initial classification |
| --- | --- |
| Missing CI and tested release controls | Launch blocker |
| Trusted ingress, rate-limit topology, account export and deletion | Launch blocker |
| Provider credentials, production database privileges, backup and restore | Launch blocker |
| Time-sensitive assistance, planner email privacy and unsubscribe | Important but non-blocking for private testing |
| Cross-browser verification and reproducible concurrent capacity measurements | Important but non-blocking for private testing |

The repository had no checked-in GitHub Actions workflow. Local baseline verification used a separate archived checkout, PostgreSQL test database, captured email and simulated push. No real account or production provider was used.

## Stage 4B reliability and communication

Task deadline writes and timed calendar and workout writes now enqueue a debounced evaluation inside the domain transaction. The worker can schedule the next time-sensitive candidate within 15 minutes. The five-minute reconciliation remains the fallback. Job logs distinguish queue readiness delay from processing time. The tests cover a committed wake-up and suppression of a matching manual reminder before its delivery row exists. Standard appointment and workout leads remain policy defaults.

Existing accounts can dismiss the Today introduction without changing consent. Private email summaries are the default. Opt-in detailed briefings add up to six dated entries from eligible task, event, workout or commitment records. Delivery rechecks the current setting. Scoped signed unsubscribe links offer a confirmation page and a form POST. A GET leaves settings unchanged. Planner assistance and manual reminders have independent email opt-outs. The token depends on the corresponding delivery record and the signing secret. [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058.html) · [Resend custom headers](https://resend.com/changelog/custom-email-headers)

Overdue groups retain stable keys and use a 24-hour inbox cooldown or calendar-day external cooldown. Weekly and monthly digests catch up on the following local day. The traced baseline and verification suite emitted no queued-query warning. Recurrence reads used during reminder transactions and meal-copy reads now execute in sequence. The isolated Money repository probe did not reproduce the warning, so the exact historical application path remains unconfirmed.

## Production configuration

The API and worker use explicit connection caps, verified HTTPS origins and a required production webhook secret. On production startup they check the queue installation. Run `npm run db:deploy` and then `npm run db:prepare:queues` from a built release workspace with release credentials. The persistent services use their separate runtime credentials. See the [production topology proposal](adr/0007-portable-production-topology.md).

The production-shaped smoke test used dummy provider configuration and an empty test database. Startup failed before queue provisioning, then the API and worker started independently after the release commands. No provider requests were made. All 59 API tests passed at this checkpoint.

## Security and account data

The service continues to distrust forwarded client IP headers. The initial supported topology uses one API replica and an explicitly rate-limited ingress. If an approved proxy topology needs trusted client address forwarding, verify its network boundary first. Cookie security, browser write-origin enforcement and expected-account checks remain in place. A production-shaped smoke test on loopback confirmed Secure, HttpOnly and SameSite=Lax cookie attributes, exact credentialed CORS, no-store, Helmet CSP and HSTS. Both processes started under a separate non-owner PostgreSQL role and the worker completed its periodic sweeps. The smoke did not exercise actual TLS termination or provider permissions. Email verification gates planner email delivery while unverified accounts can still use the planner. The existing notebook codec restricts records to an allowlisted structured document and validates saved links.

Settings can download an owner-scoped JSON archive. Exports exclude authentication secrets, push credentials and provider records. Exact integer amounts are strings. A single download is capped at 1,000 records per collection, 50 notebook pages and 16 MiB. Larger exports need a paged delivery path before broad rollout. Account deletion requires the current password and an explicit confirmation, and removes sessions, planner records, dispatches, local push registration and inactive queue jobs associated with that account. In-flight sends that already crossed into a provider remain outside the database transaction. Late provider webhooks may leave an opaque operational record.

The disposable-account suite verified export isolation, password confirmation, cross-origin rejection, expected-account checks, queue removal and suppression of a deleted account’s pending email. All 60 tests passed at this checkpoint. A separate read-only driver probe reproduced the warning at `pg/lib/client.js:780` by issuing three concurrent queries on one client. The traced application suite stayed clear.

## Database recovery

The synthetic drill applied Stage 4B’s migrations, seeded a recurring task, completion, paid snapshot, notebook, notification, preferences and queued email dispatch, then upgraded and restored to an isolated destination. The first successful local restore took 264 ms and matched the synthetic snapshots. See [database operations](operations/database.md) for release roles, recovery targets and the drill command.

The final drill upgraded the Stage 4B fixture through all 20 application migrations and restored the account, workspace settings, recurrence and completion, payment history, notebook page, notification, assistance preferences and queued delivery. The two final local restores took 284 ms and 265 ms. This is a synthetic restore time. Managed backup encryption, PITR, runtime-role grants and recovery timing require approved staging.

The schema already indexes account and date reads for planner records and inbox pagination, and assistance scans have a due-date index. Weekly recurrence expansion and aggregation use bounded ranges. Notebook search remains within the selected owner notebook. A local EXPLAIN ANALYZE probe observed sequential scans on the small task, inbox and notebook tables. All three sample queries executed in under 1 ms. That fixture is too small to establish index selection on production-sized data. No new planner index was added. Verify plans at the first representative staging volume and reserve database connections for migration and incident access.

## Worker, email and Web Push

The PostgreSQL release step provisions queue names and policies. A local check verified the retention defaults updated on all eight previously provisioned queues without rewriting existing jobs. Handler attempts use bounded retries, backoff and expiry and move terminal failures to a dead-letter queue. Work records and queued dispatches can commit together. The worker revalidates ownership, visibility, consent, source and expiry. Stable idempotency keys guard email retries and per-device receipts prevent retrying a successfully recorded push device. There is a gap if an external provider accepts a send before the worker records it. Restoring or manually replaying a queue can repeat external sends.

All 61 API tests passed across seven suites, with real PostgreSQL, capture-only email and simulated push. Coverage includes isolated account-data operations, transactional queue reservation, transient retry while unrelated work continues, signed duplicate and out-of-order webhook checks, source and consent revalidation, partial push delivery and account deletion with pending jobs. The captured email test also simulated a database failure after capture acceptance and confirmed the retry reused its send key. A queued detailed briefing was delivered as a private summary after consent changed. The synthetic load script verified work committed while the worker was offline and recovered after restart. Killing a worker at the moment of actual provider acceptance and real mobile delivery were outside local verification.

The worker provides optional loopback liveness and readiness. A checkpoint run stopped only the isolated database and confirmed liveness remained HTTP 200 while readiness returned HTTP 503. Pino logs capture request IDs, HTTP latency and status, job IDs, queue wait and processing duration, retries, provider attempt outcomes, and queue depth and age. Worker samples include PostgreSQL probe time, RSS and CPU. Metrics avoid account-level dimensions. Job and request IDs correlate each path independently. Cross-process request-to-job tracing and API runtime metrics remain candidates for the approved observability setup. [Runbooks and alert thresholds](operations/runbooks.md)

Bounce and complaint callbacks update delivery state. Recipient-level suppression depends on the approved provider policy and still needs an end-to-end test. Live sender verification, DNS policy, callback URL, live provider and network delivery, real-device tests and a reviewed secrets rotation procedure are part of Stage 5B. [Resend sender requirements](https://resend.com/docs/dashboard/domains/introduction) · [Apple Web Push requirements](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers) · [Provider checklist](operations/runbooks.md)

## Browser and accessibility

The four Playwright workflows passed in Chromium and Firefox against a production build served with an SPA fallback and isolated API and worker processes. The tests exercise session recovery, responsive onboarding, reduced motion, focus restoration, calendar and task deep links, notebook autosave recovery, financial editing, assistance settings, notification navigation, profile download and deletion, and simulated push registration and cleanup. Browser tests use synthetic accounts. The modal title association is unique per dialog. The browser review includes accessible names and states, keyboard access, responsive overflow and one contrast sample. Full screen-reader testing, Safari and actual mobile controls need separate verification. [Browser checklist](operations/browser.md)

The web build measured about 126 kB gzip initial JavaScript and a 136 kB gzip deferred Notebook editor. Today and Calendar route chunks were about 6.1 and 4.6 kB gzip. The build reports upstream client-directive bundling warnings. The full local build and route tests passed.

## Local capacity and delivery timing

Run `DATABASE_URL="$TEST_DATABASE_URL" npm run db:deploy` against a dedicated loopback database, build the API, then run `node scripts/stage5-load.mjs` with `DATABASE_URL` unset or pointing to a different database. The script runs only against synthetic local accounts with capture transports. For each concurrency level it exercises 80 mixed HTTP requests over session, Today, a bounded schedule with recurring rows, inbox reads, money totals, notebook search and assistance insights. It also measures concurrent task and revision-checked notebook writes. The two datasets held 8 and 60 tasks, 2 and 10 expenses, and a notebook page each. The local host used a Ryzen 5 7535HS, 12 logical CPUs, around 7.4 GiB RAM, Node 24.21 and PostgreSQL 18.7 with default application pool caps and two worker slots per queue.

| Concurrent requests | Requests/s | p50 | p95 | p99 | Errors |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 53 | 11 ms | 42 ms | 104 ms | 0/80 |
| 4 | 85 | 41 ms | 79 ms | 93 ms | 0/80 |
| 12 | 97 | 100 ms | 197 ms | 209 ms | 0/80 |

At 12 concurrent requests, Today, schedule and assistance insights drove the tail. Task creation took 11–12 ms and notebook saves 14 ms in the two-account write sample. The post-batch snapshot showed 23 idle PostgreSQL sessions across the two processes. It measured retained sessions, not live peak connection utilisation. Worker RSS samples were about 259–277 MiB. This workload demonstrates local behaviour on small datasets. It cannot establish public traffic capacity or long-running resource growth.

In the two-account timing sample, a healthy worker persisted timed appointment notices 0.99–1.00 seconds after eligibility and attempted the separately configured briefing sends after 1.85–1.88 seconds, with acceptance confirmed in the capture ledger. After a planned worker stop and restart two seconds after eligibility, appointment inbox persistence took 4.68–4.70 seconds from eligibility and 2.67–2.70 seconds from restart. Captured briefing attempts took 5.18–5.20 seconds from eligibility and both were accepted. In the healthy sample, the two targeted evaluation jobs were scheduled about 65 seconds before eligibility, started around 0.85 seconds after eligibility and ran for about 0.15 seconds. The resulting capture jobs started roughly 0.9 seconds after enqueue and took 0.13–0.14 seconds to finish. The log records start delays across all jobs, including overdue work claimed during recovery. Timing targets in staging should distinguish these channels from external provider latency.

Initial staging targets for a comparable workload are p95 below 300 ms on ordinary reads, p95 below 500 ms on the combined Today and schedule projections, and targeted in-app notices within one minute while the worker is healthy. Use bounded five-minute reconciliation and the account scan cadence for missed scheduling rather than promising a hard deadline during backlogs. Measure briefing deliveries in minutes and respect quiet hours and catch-up windows. Provider acceptance and device receipt require separately approved tests.

## Release and dependency verification

Repository checks passed with `npm ci` on the baseline lockfile, `npm run db:generate`, `npm run lint`, `npm run format:check`, `npm run check`, `npm run build`, the PostgreSQL-backed `npm test`, the capture-only browser harness and the seeded restore drill. The initial CI workflow includes these build and test gates with an isolated PostgreSQL 18 service, both browser engines, and audit checks. The workflow also builds the API and worker image. The restore drill remains an operator command. Local development commands returned successful web and API responses on isolated ports. The workflow YAML was parsed locally. A GitHub-hosted run and production-provider deployment are outstanding. Docker Desktop integration was unavailable in the local WSL environment, so the image build remains unverified.

The production audit reports zero advisories. The full audit reports 18 moderate development findings through Jest’s reporters, runtime and configuration globs, plus the Jest coverage path through `babel-plugin-istanbul` and `test-exclude`. The audit-suggested Jest 30.4.2 pin was tested in a disposable resolution and still reported all 18. The existing lockfile remains in use. A forced downgrade or out-of-range glob override would change coverage dependencies without a verified remedy. The vulnerable matching paths run in development discovery and coverage, outside the production runtime. [Glob advisories](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g) · [Minimatch advisories](https://github.com/advisories/GHSA-c859-jr93-m5j4)

## Remaining release gates

| Classification | Outstanding work |
| --- | --- |
| Launch blocker | Approve a provider, region, domains, real budget and one-replica ingress policy. Verify the runtime container, private database, TLS, CORS, cookie flags, host CSP and effective source rate limits in staging. |
| Launch blocker | Verify GitHub-hosted CI, managed backup access and timed restore, separate role grants, provider DNS and signed callbacks, and real consented email and push delivery. |
| Important but non-blocking | Improve large account export availability, carry out full screen-reader, touch and Safari checks, confirm long-running capacity and PostgreSQL plans on a larger data store, and implement an approved retention job for delivery ledgers. |
| Important but non-blocking | Retest the historical transactional warning when an application-level reproduction is available, and resolve the development-only advisories with a compatible dependency release. |
| Post-launch improvement | Revisit tracing, retention automation, extended failure injection and paid observability when usage warrants them. |

The branch is ready for Stage 5A engineering review and a provider decision. Production deployment remains gated by the approved Stage 5B checklist. [Runbooks](operations/runbooks.md) · [Data and retention](operations/privacy.md) · [Provider comparison](adr/0007-portable-production-topology.md)
