# My Life workspace

[My Life reference](<my life.jpeg>) defines the desktop composition. The landing page keeps the cream background, week controls and three life-area panels. The landing page shows the activity strip when there is relevant data, three life-area panels, and a Quick actions row. The panels bring back workout progress, measurements, routines and check-ins, an interactive shopping preview, planned meals, spending and upcoming bills. Shortcuts open the specialised workspaces directly. Dayfold keeps Poppins from the accepted V2 screens. Notes remain in their own destination. There is no aggregate life score or universal goal chart because those measures have no canonical source.

## Capability preservation

| Capability | Current experience |
| --- | --- |
| Fitness | The training workspace retains planned and logged workouts, goals, training calendar, history, removal and reminders. Personal records uses the existing measurement editor with the same dated records. |
| Self-care and habits | Self-care has routine checklists, activities, and product inventory. Self-care, Home and Plan use one shared creation flow. It offers simple completion, repeatable checklists or both according to which capabilities are enabled. The original kind, recurrence, ownership, dated step history and reminder settings still apply. Previous Rules links open Plan's Habits & commitments view with their date and record intact. |
| Check-ins | Personal records displays week history and edits a selected day with the same water, mood and energy component and API as Today. Measurement records stay distinct from check-ins. |
| Shopping and meals | Groceries retains list management, copying and ordering, item purchase status, optional quantity, unit and category, and date context. Meal planning retains dated and saved meals and last-week copying. |
| Household upkeep | Home uses the existing task and routine editors and can create simple habits through the shared routine chooser. Entries created there default to the Home category. Scheduled recurring tasks come from the shared occurrence API. Grocery lists stay in their own domain. |
| Finances | The finance workspace has focused bills, transactions and budget views plus an overview. Currency-specific arithmetic, recurring obligations and paid snapshots still come from Money. Automatic and manual obligations are visible as such. Schedules open the source without duplicating it. |
| Personalisation | Users can add, hide, restore and reorder the three My Life cards. The same dialog can enable a capability omitted during setup. Existing Workspace Settings still manages capability ordering, names and operational visibility. |

## Data and operational behaviour

My Life presentation uses `GET/PUT /api/v1/users/me/life-spaces`. It stores the ordered visible IDs in an array on `UserPreference`. The additive migration supplies the default Wellbeing, Home and Finances order for existing accounts and new rows. An empty array is valid. The account guard owns scope, the DTO validates known unique IDs, and the Users repository atomically writes the preference. Existing preferences and module responses retain their contracts.

Wellbeing opens to a weekly movement and measurements summary, editable check-ins and interactive routine occurrences. Home opens to a shopping preview, meal plans and household upkeep. Finances opens its Money overview. Specialised tabs keep the selected date and browser history. Legacy dated grocery links still open the relevant shopping list or meal plan, and older spending and income links open Transactions.

My Life cards are presentation only. Hiding one does not change Module settings, projections, history, reminders, assistance channel preferences or ownership. Existing module-disable policy still suppresses the relevant projections and future reminder delivery. Enabling a capability explicitly uses that existing module API. No planner records need conversion.

## Outstanding decisions

- Measurable targets currently exist within their owning features, including the Fitness goal and the water check-in. A generic duration or quantity habit requires a definition for targets, units, observations, missed occurrences and historical edits.
- Home association uses the existing category. Renaming a category or assigning existing routines to a life area remains an explicit taxonomy decision. Existing records are not classified by title or migrated.
- The three space layouts are fixed product capabilities. A general user-created space model is outside this pass.
- The Home task preview uses bounded existing list and occurrence queries. Full pagination stays in Tasks.
