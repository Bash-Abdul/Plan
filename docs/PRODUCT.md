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

The browser app provides sign-in, registration, onboarding, workspace and preference settings, and a profile summary. Stage 3B makes Tasks, Calendar, commitments, habits and routines editable and persistent. Today shows live schedules, progress, upcoming events and unfinished tasks. Tasks, Calendar, Self-care and Rules are the modules currently available to enable. Groceries, Fitness, Notebook and Money are hidden from module selection, navigation and search until their features are ready. Self-care product inventory remains unavailable. Today trackers and reminder delivery are unavailable.

A task's scheduled date says when to work on it. Its deadline says when it is due. Moving an unfinished task to today keeps its deadline and history. All-day events keep their calendar dates. Timed repeating events follow the event's scheduling timezone. Schedule edits and series retirement take effect tomorrow. Past completion records keep their original dates.

Existing browser-local planner payloads remain available for separately authorised recovery. The app does not read or migrate them as part of signing in.

## Personalised workspaces

Today is permanent. Tasks, Calendar, Groceries, Self-care, Fitness, Notebook, Money and Rules are optional modules. Users can choose modules during onboarding, enable or disable them later, reorder navigation and give modules custom display names. Categories, routines and trackers remain configurable within their respective domains.

Disabling a module hides it from navigation and excludes its records from visible Today schedules, reminders, summaries and completion calculations. Its schedules, recurrence rules and completion history remain intact. Re-enabling it restores access to those records and their history. For future reminder delivery, the proposed policy is to suppress notifications while the source module is disabled and resume future eligible reminders when it is enabled, without replaying suppressed alerts. Historical progress views retain their source records and apply current visibility when deriving Today totals. Confirm notification behaviour and historical reporting UX before implementing them.

Onboarding saves module choices before offering a skippable mascot-led tour. The tour introduces Today and the enabled modules with examples. Existing accounts can replay it from Workspace Settings. Onboarding and workspace settings apply the saved order and labels to navigation and handle direct links to disabled modules. Today excludes disabled sources from its schedules, summaries and progress calculations.
