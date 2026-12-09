# Stage 3B engineering review

The Stage 3A app used account-backed workspace settings and an empty planner compatibility context. The prototype model could represent several kinds of records but provided no durable ownership boundary, transactional editing or reliable data provenance. Stage 3B connects Tasks, Calendar, commitments, habits, routines and Today. The other domain views remain previews or explicitly unavailable.

## Persistence design

Controllers call services, which enforce ownership, business rules and transaction boundaries. Domain repositories execute queries through Prisma. The users refactor preserves the Stage 2 API, read-only defaults, transactional onboarding and concurrent workspace replacement. Shared transactions use an async-scoped database context. Better Auth and health checks keep their infrastructure access. See [ADR 0001](adr/0001-mandatory-domain-repositories.md).

Recurrence uses bounded date expansion and versioned rules. Only explicit state changes and routine step completions are stored. This keeps history without materialising future rows. Schedule edits and retirement take effect tomorrow. Current titles and step labels can appear on historical occurrences. See [ADR 0002](adr/0002-bounded-occurrences.md).

## Migrations and API

| Migration | Persistent records | API routes beneath `/api/v1` |
| --- | --- | --- |
| `20261209010000_tasks` | Tasks, owned categories and stable checklist items | `/tasks`, `/tasks/categories`, `/tasks/:id`, completion, schedule and subtask routes |
| `20261209020000_calendar` | Calendar events with all-day dates or timed instants | `/calendar` for date-range reads and `/calendar/events` for writes and event details |
| `20261209030000_recurrence` | Series versions, occurrence exceptions, rules, routines, stable steps and dated completions | `/rules`, `/rules/:id`, dated occurrence routes for Tasks, Calendar and Rules, and dated routine step routes |
| No Today migration | Read-only projection across enabled modules | `GET /today` with an optional account date |

A scheduled date and a deadline are independent. Carrying a task forward moves its schedule and preserves the ID and deadline. Calendar projects scheduled tasks from Tasks. Today reads each enabled domain and counts only eligible activities, without duplicating their data. Disabled modules remain owned resources and can be accessed again on re-enable. The [design documents](design/HLD.md) describe API ranges, ownership, state transitions and failure behaviour.

## Verification

- The original 16 tests passed after the users repository refactor and before the new domain work.
- The final API suite passed 22 tests against isolated PostgreSQL. Coverage includes ownership, workspace concurrency, scheduling and deadlines, DST, recurrence history, stable routine steps, transactional rollback and Today visibility.
- Three Chromium workflows passed against the running Nest API and isolated PostgreSQL. They cover workspace and account switching, route and network recovery, planner edits and deletion, Calendar projections, routine step history, Today mutations and progress, and persistence after reload and a fresh sign-in. The Today layout had no horizontal overflow at 390 pixels. Existing browser storage tests confirmed the legacy payload remained intact.
- All four migrations applied to an empty database. The three Stage 3B migrations also applied to a seeded Stage 3A database. The upgrade preserved the saved timezone, theme, onboarding timestamp, module order, visibility and label.
- The root clean install, lint, formatting check, type checks and production build passed. Vite reported ignored third-party module directives. npm reported 18 moderate advisories during the clean install. Advisory remediation and a multi-browser accessibility review remain open.

## Performance and limitations

Calendar, Tasks, Rules and Today cap their date windows and result sets. Series versions and exceptions are fetched in batches, and Today queries the enabled domains in parallel. The production web build retains lazy domain routes. The entry chunk was 125.04 kB gzip. The Tasks, Calendar, Rules and Today route chunks were 1.67–2.62 kB gzip each, excluding shared chunks. Production load has yet to be measured. Large views can truncate results and progress totals, with a notice in the UI.

Monthly recurrence skips absent dates. A generated timed occurrence uses the event's timezone and elapsed duration. Recurring task checklist state is shared across the task definition, while task completion is per occurrence. Today offers carry-forward for single tasks only. Moving one instance of a series independently, historical snapshots of labels and order, and custom recurrence intervals are outside this implementation.

Stage 3C still needs email, background jobs, reminder policy and delivery, production rate limits and proxy configuration. Task scheduling and completion, event rescheduling, occurrence changes, recurrence revision and deletion provide domain operation boundaries for that work. Legacy browser data remains untouched. Review production backups, load, accessibility and the remaining domain integrations before release.
