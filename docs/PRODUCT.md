# Product

Dayfold is a calm, all-in-one personal planner for organising daily life, responsibilities, routines and progress. It is intended for general use. Categories, routines, activities and trackers should be customisable; the prototype already supports typed categories, routine steps, activity types and custom completion trackers. Some defaults remain fixed and need future product decisions.

## Existing planner layouts

| Domain | Prototype layout and controls |
| --- | --- |
| Today | Selected-day schedule/tasks, upcoming activities, reminders, habits, completion progress, water, mood, energy and custom trackers |
| Tasks | Day/week agendas, category filter, priorities, times, completion, carried-over tasks and next seven days |
| Calendar | Month/week/day views of scheduled records, event editing and recurrence |
| Groceries | Shopping lists and items with quantities/completion, weekly meals, copy previous week and saved meals |
| Self-care | Scheduled/all routines, weekday selection, step completion and product stock inventory |
| Fitness | Weekly workouts, duration and completion, weekly goal, training calendar and weight/nutrition entries |
| Notebook | Notebooks and pages, editable titles, rich text formatting, lists and undo/redo |
| Money | Month/week income, spending, paid/unpaid recurring bills, budget and category breakdown |
| Rules | Personal commitments and habits |

All eight planner modules are available during onboarding and in Workspace Settings. Groceries includes shopping lists and weekly meal plans. Self-care includes routines, personal activities and an inventory of products with stock counts. Today’s Trackers hold the daily water, mood and energy check-in. Fitness includes workout plans, dated logs, measurements and weekly goals. Notebook provides searchable pages with rich text and autosave. Money shows income, spending, bills and monthly budgets in each recorded currency. Weekly and monthly paydays appear as expected until marked received. Confirmed income keeps its recorded amount and currency.

Today shows schedules, progress, upcoming events, unfinished tasks and daily check-ins for enabled modules. Planned meals appear in the schedule. Planned workouts count towards daily progress. Tasks, Calendar, habits, routines, scheduled personal activities and workouts can deliver reminders through the inbox and verified email. General-purpose custom trackers remain future product work.

A task's scheduled date says when to work on it. Its deadline says when it is due. Moving an unfinished task to today keeps its deadline and history. All-day events keep their calendar dates. Timed repeating events follow the event's scheduling timezone. Changes to Task, Calendar and Rule schedules take effect tomorrow. Money edits update unpaid bill projections and preserve paid snapshots. Past completion records keep their original dates.

Existing browser-local planner payloads remain available for separately authorised recovery. The app does not read or migrate them as part of signing in.

## Personalised workspaces

Calendar can show dated planner activities from enabled modules and filter those domains independently of navigation. Scheduled dates and deadlines have separate meanings. Optional shopping dates and explicit note reviews appear only when a user schedules them. Automatic billing is a payment designation. A bill remains expected until the user confirms a payment.

Today is permanent. Tasks, Calendar, Groceries, Self-care, Fitness, Notebook, Money and Rules are optional modules. Users can choose modules during onboarding, enable or disable them later, reorder navigation and give modules custom display names. Categories, routines and trackers remain configurable within their respective domains.

Disabling a module hides it from navigation and excludes its records from visible Today schedules, reminders, summaries and completion calculations. Its schedules, recurrence rules and completion history remain intact. Re-enabling it restores access to those records and their history. Reminders are suppressed while the source module is disabled. Re-enabling the module resumes future eligible reminders. Historical progress views retain their source records and apply current visibility when deriving Today totals. The inbox keeps previous notifications and marks links unavailable when their source is hidden or removed.

Onboarding saves module choices before offering a skippable mascot-led tour. The tour introduces Today and the enabled modules with examples. Existing accounts can replay it from Workspace Settings. Onboarding and workspace settings apply the saved order and labels to navigation and handle direct links to disabled modules. Today excludes disabled sources from its schedules, summaries and progress calculations.

Today surfaces a short list of unresolved conditions such as overdue tasks, upcoming payments and scheduling conflicts. Assistance preferences control which planner domains, briefings and channels are eligible. Browser alerts use generic copy, and turning an assistance channel off leaves manual reminder settings separate.

## Account data and communication preferences

Users can download an account-scoped JSON archive or delete their account from Profile after confirming their password. Today introduces assistance to existing accounts that have yet to choose it. Assistance stays disabled for those accounts until enabled. Private aggregate email summaries are the default. Users can opt into more detailed briefings or unsubscribe from the corresponding planner email category without signing in.

## V2 My Life spaces

My Life groups activities into Wellbeing, Home and Finances. Space cards can be added, hidden, reordered or restored separately from enabling a capability. Hiding a card keeps its data, schedule projections and reminders. Workspace module settings continue to govern capability availability and delivery eligibility. Plan exposes routines, habits and commitments where Rules used to appear in navigation. Domain data remains canonical. See the [V2 My Life capability audit](design/v2/MY-LIFE.md).
