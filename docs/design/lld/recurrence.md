# Recurrence

Calculate daily, weekly and monthly occurrences within a bounded date window. Use stable series and calendar-date identity. Selected weekdays can constrain weekly patterns. The 31st skips shorter months. Preserve historical schedule versions and completion exceptions after changes. Store only exceptions and explicit completions. Timed recurrence retains the scheduling timezone and wall time across daylight-saving changes.

Rule versions have inclusive effective starts and exclusive effective ends. The first start is the series anchor. A series update closes its active window before inserting a version for tomorrow. Retiring a series closes the window and prevents future entries. Existing completion and skip records are retained, though an exception on a future date is only visible if the resulting schedule still includes that date. Historic schedule times and completed step IDs remain readable.

API occurrence operations use an owner-checked domain route and an ISO date. Open removes the exception, completed and skipped upsert their respective states. Invalid dates or dates outside the effective rule are rejected. Timed rules use explicit IANA zones and preserve the event's local time plus elapsed duration. See ADR 0002.
