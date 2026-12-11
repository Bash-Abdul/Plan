# Stage 4 engineering review

Stage 4 connects the five remaining domain milestones and completes the Today integration milestone. All eight workspace modules can be enabled during onboarding or in settings. PostgreSQL is the source of truth. Disabling a module preserves its records and history. The original browser payload remains untouched.

| Milestone | Persistent records and behaviour |
| --- | --- |
| Groceries | Account shopping lists with ordered, categorised items, quantities, units and purchase state. List copies use new IDs and start unchecked. Dated and saved meal plans support weekly reuse. |
| Self-care | Personal activities use existing Rules series, categories and occurrence completion. Daily check-ins store separate water, mood and energy observations. |
| Fitness | Workout plans, independent historical logs, dated goals and named, unit-bearing measurements. Scheduled workout reminders use Stage 3C. |
| Notebook | Account notebooks and child pages with validated rich-text JSON, searchable text and a revision for conflict detection. |
| Money | Income, expenses, bill plans, dated payment snapshots and calendar-month budgets. Entry currency and exact minor units are retained. Date-range and category totals use the entire queried period. |
| Today | Selected-day meals, scheduled workouts and check-ins join the existing task, event, habit and routine views. Workout completion counts come from the entire day's plans. |

## Schema and API

The five additive migrations add Groceries, Self-care, Fitness, Notebook and Money in order. They retain existing accounts, preferences, planner records and communication records. Self-care adds the activity kind to scheduled Rules. Fitness adds a workout reminder source. The owning repositories manage all application queries and participate in the established async-scoped transactions when services coordinate atomic operations.

| API path under `/api/v1` | Operations |
| --- | --- |
| `/groceries/lists` and nested `/items` | Listing, CRUD, purchase state, atomic item ordering and list copy |
| `/groceries/meals` | Weekly plans, saved meals, CRUD and idempotent prior-week copy |
| `/routines` and `/self-care/check-ins` | Existing Rules APIs for personal activities, dated completion and check-in range/read and replace |
| `/fitness`, `/fitness/plans`, `/fitness/logs`, `/fitness/measurements` and `/fitness/goal/:date` | Date-range training, workout plans and completion, standalone logs, measurements and dated goal changes |
| `/notebooks` and nested `/pages` | CRUD, title and content search, revision-checked page saves |
| `/money`, `/money/entries` and `/money/budget` | Date-range and currency summaries, entry CRUD, dated bill payment and reopening, monthly budgets |
| `/today?date=YYYY-MM-DD` | Selected-day projections for enabled domains only |

Frontend routes are lazy-loaded and use account-scoped TanStack Query, fetch cancellation and expected-account checks. Mutations invalidate the affected projection. Tiptap is loaded with Notebook and stores allowlisted content JSON. Autosave keeps a single request in flight and recovers from a failed request in the open tab. Conflict recovery lets a user load the current server revision after reviewing their draft.

List and date-range reads are bounded, indexed by owner and parent where appropriate, and report truncation where the domain can exceed the display limit. Fitness progress and Money totals stay accurate beyond the displayed rows. Today only requests enabled projections. Financial entries and notebook contents remain in their own modules. See the [domain decisions](adr/0004-stage-4-domain-data.md) and the focused LLDs for [Groceries](design/lld/groceries.md), [Self-care](design/lld/self-care.md), [Fitness](design/lld/fitness.md), [Notebook](design/lld/notebook.md), [Money](design/lld/money.md) and [Today](design/lld/today.md).

## Limits and release work

General-purpose custom trackers and legacy data recovery need separate product work. A later layout pass added Self-care product inventory and brought check-in editing to Today. Notebook drafts are held in the open tab. Workouts may be logged independently of a plan. Scheduled reminder sources cover tasks, events, Rules occurrences and workouts. Groceries, Notebook and Money have no reminder sources. Bounded range screens surface the first results and let users narrow the period.

Stage 5 retains responsibility for production deployment and operations, backups and restore drills, production email verification, production security and privacy review, broader accessibility coverage and release monitoring.

## Verification

- Ran a clean workspace install, strict TypeScript checks, production builds, ESLint, Prettier and `git diff --check`. The Notebook editor stays in a lazy route chunk of about 423 kB before compression.
- Ran 40 API and unit tests across five suites using an isolated local PostgreSQL database and captured email. Coverage includes Stage 3C regressions, ownership, atomic updates, recurrence, reminder eligibility, historical snapshots, exact totals and rich-text validation.
- Ran all four Chromium flows. The focused Stage 4 rerun also checked recovery from an interrupted Notebook save, fresh sign-in, and Money and Notebook at 390 pixels.
- Applied all migrations to an empty PostgreSQL database and upgraded a seeded Stage 3C database. The upgrade retained its task, account and notification preferences, and reminder. All five Stage 4 migrations were also applied to the existing local development database.
- The runtime dependency audit reported zero advisories. The full development install reported 18 moderate advisories through the Jest dependency tree.
- Verified `npm run dev:all` against the existing local PostgreSQL database. The web server returned HTTP 200, the API readiness probe returned OK, and the Money route required authentication. The local reminder worker started with the capture transport.
