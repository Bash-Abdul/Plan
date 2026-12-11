# Fitness

A workout plan stores the user's intended date, time, duration and category. Completing it records a log with a snapshot of those fields. An independently logged workout has no plan ID. Removing the plan unlinks a completed log and retains its details. Plans integrate with the existing reminder worker. A completed or removed plan is ineligible for delivery.

The training view reads the selected week with accurate counts, minutes and active days calculated independently of displayed rows. Weekly goals take effect on a calendar date. New goals leave prior weeks' goals in place. The health log keeps a named metric, exact user-entered decimal, measurement unit and date. The application never mixes health metrics across units or derives nutritional forecasts.
