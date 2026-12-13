# Today redesign

[Dayfold Today Dashboard.png](<Dayfold Today Dashboard.png>) is the approved desktop reference. The implementation uses the same greeting and week row, wide briefing and agenda column, and narrower reminders, progress, habits and check-in column. Small screens stack the columns. Dark mode uses the same layout.

## V1 capability audit

| Capability | Where it is now |
| --- | --- |
| Date navigation and configured week start | Compact weekly selector with accessible date labels, previous and next week, and a return to today |
| Add and edit tasks, toggle tasks and recurring occurrences, move incomplete work | Agenda and Unscheduled tasks. The carry-forward operation uses the existing Tasks action. |
| Workouts, events, routines, meals and domain projections | Agenda rows link to their existing records. Workout completion and routine steps stay interactive. Untimed habits can be logged in the habits card. |
| Progress and module shortcuts | One daily progress card. Module totals link to their pages and the server’s completeness check is preserved. Empty modules remain accessible through Plan or My Life instead of standalone Today cards. |
| Unscheduled tasks | Today combines the existing open-task page and the dashboard backlog. The full Tasks page remains available when the list is capped. |
| Upcoming events, holidays, commitments, and reminders | Worth remembering includes events, applicable holidays and supported schedule projections. The list shows the first three items and provides an expansion control for the rest. Delivered reminders remain reachable in the header inbox and appear on Today when relevant. |
| Water, mood and energy | Quick check-in. Water includes step controls and direct amount entry. The legacy tracker deep link still opens the card. |
| Assistance introduction and contextual insights | Below the agenda. Today surfaces the delivered morning briefing when available and calculates the fallback summary from current records. |
| Module visibility, ordering and custom names | Today still filters by enabled modules. The shell keeps stable domain links and preserves workspace ordering within navigation groups. Plan, My Life and Notes are unchanged in this pass. |

## Product gaps

- The existing notification action marks a briefing read. A Later action needs a durable snooze policy and API contract.
- Daily habit streaks and a focus-time total are not available consistently across the current domain projections. Today shows real routine step counts and known activity durations.
- The general task list does not offer a dedicated paginated unscheduled filter. Today labels the subset when more open tasks are available.


## Visual verification

The populated light capture uses a 1536 × 1024 viewport. The left and right columns measure about 865 and 576 pixels, with a 26-pixel gutter. The briefing starts about 2 pixels above the reference and the agenda about 4 pixels above it after the spacing adjustment. The right column remains in the same order in dark mode. At 390 pixels the two columns stack without horizontal scrolling. All captures use isolated local records created through the real domain APIs.

The sample data gives different progress totals from the reference. Footer links, contextual insights and delivered reminders can extend the page. The desktop header retains search and theme controls.
