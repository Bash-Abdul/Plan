# Self-care

The Self-care workspace uses the existing Rules series for scheduled routines and standalone personal activities. A routine remains a dated checklist with stable steps. A personal activity has one completion state per occurrence. Both share Rules scheduling, exceptions, category labels, and the existing reminder paths. Workspace visibility uses the Self-care module ID. No new engine or duplicate occurrence rows are needed.

Daily check-ins are observations keyed by account and calendar date. Mood and energy are optional values from 1 to 5. Water is an optional glass count from 0 to 30. Empty observations can be cleared. Date-range reads are bounded to 93 days. A check-in is independent of the completion calculation for planned activity.

The Today Trackers card edits checked-in water, mood and energy for its selected local calendar date. The API continues to serve recorded dates. A patch updates only the supplied metrics, including explicit null values, in one owner-and-date upsert so independent changes from different tabs do not overwrite one another.

Self-care’s Products tab lists account-owned care products. The inventory endpoints provide create, rename, update stock and remove operations. Stock is an integer from 0 to 9,999. The inventory is capped at 100 products and ordered by name with a stable ID tie-breaker. Adding an item serialises per account for the limit check.

Routine templates include optional instructions on each step. Existing occurrence completion stays tied to the same step ID when its instructions change. Today’s schedule opens the routine’s dated steps in place. The routine completion indicator is derived from those steps. Tasks of the same name remain independent.
