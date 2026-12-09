# Today

Read a bounded projection from enabled Tasks, Calendar, Rules and Self-care services. Compute the day in the account timezone. Include today's activity, independent deadline signals and a short upcoming event window. Data stays in the owning domains. Mutations use their endpoints and invalidate the associated dashboard queries.

`GET /today` defaults to the current account date and accepts an optional `date=YYYY-MM-DD`. Return matching task, event, routine and habit projections along with per-module progress and a truncation flag. A single task can match its scheduled date or deadline and is counted once. Only scheduled tasks enter the schedule. Untimed commitments and one-off calendar events do not contribute to completion. Skipped occurrences are excluded. Routines contribute one activity each.

The current day also includes up to 100 unfinished single tasks with earlier schedules or expired deadlines, excluding tasks already shown for the day. Moving a task uses its existing schedule endpoint. Upcoming displays the seven calendar days after the selected date. These queries execute in bounded batches, without per-item database calls or a cross-domain snapshot. A concurrent write can briefly change one projection before another. Browser invalidation refetches affected projections.
