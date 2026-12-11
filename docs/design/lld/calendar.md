# Calendar

Events are independently owned records. A timed event stores UTC start and end instants and an IANA zone. All-day events use floating calendar dates and an exclusive end. A bounded `[from, to)` search matches intersecting ranges, including events that began before the range. Calendar adds task projections from the owning task service and does not copy tasks into event tables.

Calendar displays holidays as read-only all-day labels in Month, Week and Day views. Monthly highlights list the displayed month’s personal events and holidays in date order. The URL holds the region or off selection and defaults to England and Wales. Fixed Christmas and New Year observances appear every year. A dated bank-holiday entry takes precedence over a matching observance, while a substitute weekday has its own label.

The bundled UK dates use the [GOV.UK bank-holiday data](https://www.gov.uk/bank-holidays.json), downloaded on 11 December 2026, and cover 2021–2029. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Refresh `apps/web/src/features/calendar/bank-holidays.json` from the source by keeping each region's events and their title, date and optional notes fields.

`GET /calendar?from=…&to=…` accepts 1–93 days in the account zone, with an exclusive end. Event CRUD lives under `/calendar/events`. `PUT /calendar/events/:id/occurrences/:date` changes one occurrence. Event lists return account-zone display bounds for rendering while editors use the event's original zone. PostgreSQL checks the mutually exclusive all-day and timed field shapes and indexes owner plus date/instant range boundaries. Calendar queries that hit the event or scheduled-task caps report truncation.

Changing an event and revising its recurrence happen in one transaction after the service has established ownership and obtained a row lock. Explicit wall times in DST gaps or folds are invalid. Generated timed occurrences use the event's zone, Temporal's compatible DST resolution and the original elapsed duration. Recurring events can span up to 31 days.
