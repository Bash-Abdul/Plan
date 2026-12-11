# Tasks

A task belongs to one user. It has a title, optional notes, priority, scheduled calendar date and local time, and optional independent deadline date. Task categories are user-owned and case-insensitively unique. A composite relationship prevents assigning another account's category. Deleting a category unassigns it from its tasks in one transaction. Subtasks have stable IDs and cascade on task deletion.

The collection supports status, category, date range, overdue inclusion, sort and bounded pagination. A deadline is overdue after its date in the account timezone. A past scheduled date with unfinished work can be carried forward by moving the same task. Completing and reopening change task state without creating records. Subtasks are independent checklist items. The Tasks controller uses the authenticated identity for every endpoint.

`GET /tasks` accepts an inclusive `from` and exclusive `to` (up to 93 days), `status`, `categoryId`, `sort`, `offset` and `limit` (1–100). Range queries match single tasks by schedule or deadline and expand recurring tasks by their scheduled occurrence date. No-range queries return the task definitions. `PATCH /tasks/:id/schedule` moves an open single task. Recurring tasks use `PUT /tasks/:id/occurrences/:date`. The occurrence deadline is the versioned day offset from its scheduled date. The task owns its checklist. Checklist state is shared by the series while task completion is per occurrence.

Owner/date and owner/category indexes support the single-task list. Category and task updates lock the relevant rows, with category locks acquired before task locks when both are required. The task and its series or category changes commit together. A foreign category, missing record or invalid occurrence returns 404 without exposing another account.

A task API write can supply a category ID or a category name. The Tasks page and editor hide category controls and keep existing associations when saving. The same completion operations are available in Today’s schedule. The service resolves the name case-insensitively inside the task transaction. Category creation is serialised per account so concurrent saves reuse the same category and respect the category limit.

`GET /tasks/carry-over` lists up to 100 earlier unfinished single tasks. A scheduled date takes precedence over a deadline for carry-over. `PATCH /tasks/carry-over/today` moves all eligible rows to today in the account timezone and keeps their deadlines. Both operations use the same owner-scoped predicate.
