# Plan workspace

The [approved Plan reference](<dayfold Weekly Planning Dashboard-1.png>) defines the three-column desktop composition. Plan uses the shared Poppins typography, account theme and accent. The mobile layout uses a selected-day agenda and places its calendar filters in a disclosure beside the calendar. The desktop grid keeps due dates, date-only entries and timed entries separate. The reference places suggestions and actions in a single banner. The live banner uses separate short rows when several suggestions apply and is absent when there are none.

## V1 capability audit

| Capability | V2 location and behaviour |
| --- | --- |
| Weekly planning and calendar navigation | `/plan` is the weekly workspace. The day and month controls open the existing calendar views. Week start, timezone, holiday settings and original calendar deep links are retained. |
| Calendar filters and editing | Plan filters canonical projections by activity kind. The Calendar page retains its domain filters, holiday selector, highlights, event editor, recurrence and reminder controls. |
| Tasks and subtasks | Plan can create, open and complete tasks and shows a short unscheduled list. The Tasks page retains quick entry, task categories in the editor, priorities, deadlines, subtasks, recurrence, occurrence controls, filters, pagination and carry-forward. Its All view is directly linkable. |
| Routines, habits and commitments | Plan has a Routines & habits view using the existing editors, checklists and occurrence controls. The Self-care and Rules deep links continue to work. Deadlines includes projected commitments, bills and explicit note reviews. |
| Domain activities and ownership | Workouts, scheduled groceries, meals and other records come from the enabled modules in the existing schedule projection. Links use the canonical domain identifiers and date context supported by each editor. |
| Assistance and notifications | Plan offers actions based on unfinished work, qualifying deadlines, supported assistance insights and real workout plans or logs. Actions take the user to the relevant domain. Today shows upcoming items once, timed routines in its schedule, and delivered reminders in the header inbox. |

## Product gaps

- The Plan sidebar reads the unscheduled subset of the first open-task results. An independently paginated unscheduled view requires a server-side filter.
- Some projections open a domain and date rather than a specific editor. Meal plans lack a record deep link, and some projected bill occurrences have no occurrence editor.
- The Plan grid has no drag-and-drop, empty-slot creation, or durable dismiss and snooze. The reference's add and review actions have counterparts where supported by the existing editors.
- Schedule conflict guidance follows the existing assistance look-ahead. The grid can display overlapping records throughout the selected week.

The browser checks use isolated PostgreSQL accounts and real authenticated API requests. Screenshot data is synthetic and does not reach V1 or production.
