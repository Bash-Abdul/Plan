# Calendar

Events are independently owned records. A timed event stores UTC start and end instants and an IANA zone. All-day events use floating calendar dates and an exclusive end. A bounded `[from, to)` search matches intersecting ranges, including events that began before the range. Calendar adds task projections from the owning task service and does not copy tasks into event tables.

`GET /calendar?from=…&to=…` accepts 1–93 days in the account zone, with an exclusive end. Event CRUD lives under `/calendar/events`. `PUT /calendar/events/:id/occurrences/:date` changes one occurrence. Event lists return account-zone display bounds for rendering while editors use the event's original zone. PostgreSQL checks the mutually exclusive all-day and timed field shapes and indexes owner plus date/instant range boundaries. Calendar queries that hit the event or scheduled-task caps report truncation.

Changing an event and revising its recurrence happen in one transaction after the service has established ownership and obtained a row lock. Explicit wall times in DST gaps or folds are invalid. Generated timed occurrences use the event's zone, Temporal's compatible DST resolution and the original elapsed duration. Recurring events can span up to 31 days.
