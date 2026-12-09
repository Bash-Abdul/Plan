# Rules and routines

Personal commitments, habits and routines belong to an account. Routines contain stable step IDs. Reorder labels and steps without reassigning completion records. Persist each explicit completion or skip against its occurrence date. Archive a removed step to preserve past records. Routine settings and occurrence actions use the owning service.

`GET /rules?section=rules|self-care&from=…&to=…` returns active definitions and dated occurrences within a window of up to 93 days. Use `POST /rules`, `GET|PUT|DELETE /rules/:id`, and `PUT /rules/:id/occurrences/:date` for the owning operations. Complete a routine with `PUT /rules/:id/occurrences/:date/steps/:stepId`; it counts as complete when all steps for that date are checked. A skipped routine must be reopened before its steps can be changed.

Commitments have no schedule. Habits have a schedule and no steps. Routines require at least one step. Steps use a stable UUID, display position and active date window. Reordering or renaming updates the current presentation and leaves step IDs and completion records intact. Removing a step retires it from tomorrow. The rule row lock serialises series edits and dated writes. Invalid or duplicate step IDs roll back the whole replacement.
