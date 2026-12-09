# Product

Dayfold is a calm, all-in-one personal planner for organising daily life, responsibilities, routines and progress. It is intended for general use. Categories, routines, activities and trackers should be customisable; the prototype already supports typed categories, routine steps, activity types and custom completion trackers. Some defaults remain fixed and need future product decisions.

## Existing domains

| Domain | Current behaviour |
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

Shared functionality includes create/edit/delete dialogs, category entry, search, reminder overlay, date navigation, hash navigation, light/dark mode and browser persistence. Deleting a parent also deletes its immediate children. Today aggregates the existing records and daily logs; it does not create duplicate domain records.

## Scope boundaries

Stage 1 preserves design, typography, colours, mascot, layouts, workflows and local data. It adds no product features. The app currently uses British dates and GBP, fixed water/mood/energy options and sample content. These are prototype defaults, not a restriction of the long-term audience. Authentication, multi-device sync, a backend and mobile belong to later stages.
