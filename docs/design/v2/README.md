# Dayfold V2

Build Dayfold around a daily overview, planning ahead, everyday life, and notes. Keep each domain responsible for its own records and let the schedule and assistance projections connect them.

## Foundation

The five references in this directory are the visual specifications for V2. Build each approved surface against its own reference. [Today](<Dayfold Today Dashboard.png>) and [Weekly Planning](<dayfold Weekly Planning Dashboard-1.png>) set the horizontal navigation, cream surfaces and olive selection. V2 uses Poppins for headings and interface text. [My Life](<my life.jpeg>) suggests grouping by life area. [Notes](notes.jpeg) shows a focused workspace. [Profile](profile.jpeg) illustrates appearance and account controls, which V2 reaches through the account menu.

Reuse the React Router layouts and gates, workspace module preferences, query cache, search, notification inbox, theme switch and existing page components. Keep the existing domain URLs so bookmarks, notifications and links still work. Plan opens the existing Calendar week view when Calendar is enabled, with Tasks as a fallback. My Life groups genuine module links under Wellbeing, Home and Finances. Notes opens the existing Notebook. Optional modules still respect workspace visibility, labels and ordering within each group.

Add shared appearance tokens and an account-scoped accent preview. The preview lasts for the signed-in visit. Persisting an accent across visits can be designed with account preferences in a later phase. This foundation requires no API or schema changes.

## Later, one surface at a time

| Surface | Reuse | Separate product work |
| --- | --- | --- |
| Today | Unified agenda, progress, carry-over, routine steps, wellbeing check-ins and deterministic assistance | Decide how briefing actions, dismissals and visible streaks work before adding them. |
| Plan | Calendar day, week and month views, tasks, workouts, routines and projected commitments | A time-block grid and drag-to-reschedule interactions need explicit duration, overlap and editing behaviour. |
| My Life | Self-care, Fitness, Rules, Groceries, meals, bills, spending and budgets | Cross-domain goals, configurable life areas and a household upkeep workflow need their own product decisions. |
| Notes | Notebooks, pages, search and the revision-checked rich-text editor | Tags, favourites, trash and additional editor blocks need contracts and recovery rules. |
| Profile | Identity, workspace settings, theme, notification preferences, quiet hours, export and deletion | Account-synced accent, profile imagery, default destinations and density controls need separate review. |

Today is the first redesigned surface. See the [Today implementation notes](TODAY.md) for the V1 functionality audit and remaining product decisions. Test with an isolated local database. Keep the branch separate from the V1 deployment.

The [Sign in](signin.jpeg) and [Sign up](signup.jpeg) references cover the public account entry screens. The implemented layouts use Poppins and the existing email/password flow. Google sign-in and legal consent require separate product work.

The [Plan capability audit](PLAN.md) records how the weekly workspace preserves the existing planner workflows.

The [My Life audit](MY-LIFE.md) records presentation preferences, canonical workflows, and the remaining product decisions.
