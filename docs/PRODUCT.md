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

The Stage 3A browser app provides sign-in, registration, onboarding, workspace and preference settings, and a profile summary. The planner sections retain their layouts as read-only previews. Planner records and editing return as each domain gains a persistent API. Today will aggregate those records without duplicating them.

Existing browser-local planner payloads remain available for separately authorised recovery. The app does not read or migrate them as part of signing in.

## Personalised workspaces

Today is permanent. Tasks, Calendar, Groceries, Self-care, Fitness, Notebook, Money and Rules are optional modules. Users will be able to choose modules during onboarding, enable or disable them later, reorder navigation and give modules custom display names. Categories, routines and trackers remain configurable within their respective domains.

Disabling a module hides it from navigation and excludes its records from visible Today schedules, reminders, summaries and completion calculations. Its schedules, recurrence rules and completion history remain intact. Re-enabling it restores access to those records and their history. For future reminder delivery, the proposed policy is to suppress notifications while the source module is disabled and resume future eligible reminders when it is enabled, without replaying suppressed alerts. Historical progress views retain their source records and apply current visibility when deriving Today totals. Confirm notification behaviour and historical reporting UX before implementing them.

Stage 3A provides onboarding and workspace settings, applies the saved order and labels to navigation, and handles direct links to disabled modules. Today hides disabled module summaries in its preview. Real schedule, reminder and completion aggregation will follow domain integration.
