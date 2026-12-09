# Stage 1 assessment and verification

Recorded 9 December 2026. No backend, database, mobile application or shared contracts package was introduced.

## Baseline before edits

The prototype consisted of 559 source lines (many densely formatted), a root Vite application, three grouped screen modules, a shared editor, one model and one mixed context/UI module. Dependencies: React/React DOM 19.3.1, Vite 6.4.6, TypeScript 5.9.3, Tailwind/Vite plugin 4.3.5, Lucide React 0.468.0, React types 19.3.3 and React DOM types 19.3.0. TypeScript strict mode was already enabled. There was no test runner, lint configuration or documentation.

Before modification, `npm run check` and `npm run build` passed with no type or build errors. Baseline output: CSS `index-91Ru-eW_.css` (25.81 kB), JS `index-tY_SN9Xz.js` (275.42 kB), mascot `dayfold-mascot-BUn5JYGQ.png` (153.94 kB). A temporary copy of original source/configuration was retained in `/tmp/dayfold-baseline` for migration comparison; it is not a durable repository artifact. This environment exposes an empty, read-only `.git` directory, so Git status/diff could not be used.

The plan was to preserve screen behaviour and the persisted compatibility boundary, move the application into a workspace, split grouped screens by domain, separate context from reusable UI, and document actual boundaries and future stages. Those structural changes are implemented.

## Changes

- Root npm workspace manifest and lockfile, delegating dev/check/build/preview scripts, declared Node/npm requirements.
- Web application moved to `apps/web`, named `@dayfold/web`; build now checks types first.
- Nine domain screen folders and a shared entry-editor feature; shared calendar schedule projection remains explicitly reused.
- Separate application shell, bootstrap, planner model/context, reusable UI and styles.
- Removed unsafe context/root non-null assumptions with explicit guards.
- Existing model/storage implementation, all screen bodies, editor body, CSS, HTML, Vite configuration and mascot preserved. No dependency version upgrades.
- README, product, architecture, roadmap and persistent agent instructions added.

## Verification evidence

| Check | Result |
| --- | --- |
| Baseline strict type check and production build | Passed before edits |
| Clean root install | `npm ci --offline` passed after sandbox escalation; packages were available in cache |
| Workspace dependency resolution | `npm ls --workspaces --depth=0` passed; web linked correctly |
| Root strict type check | `npm run check` passed after normal clean install |
| Root production build | `npm run build` passed after normal clean install |
| Asset preservation | CSS and mascot output filenames/hashes match baseline; new JS is 275.58 kB |
| Source/dependency comparison | Model, CSS, mascot byte-identical; nine screen bodies and editor body identical; locked dependency versions unchanged |
| Development startup | Root dev script forwards arguments; Vite ready in 297 ms at 127.0.0.1:5174 because 5173 was occupied |
| Development HTTP | HTML and transformed `/src/main.tsx` returned successfully |
| Production preview | Root preview started at 127.0.0.1:4173; HTML, JavaScript, CSS and mascot HTTP requests all succeeded |
| Model regression smoke | Node assertions passed for seed, existing-format storage round trip, weekday recurrence, routine completion counts, month-end recurrence semantics, year-boundary dates and save failure |

These were targeted migration checks, not a newly installed automated test suite. Node smoke checks used an in-memory localStorage stand-in; they do not prove browser persistence interactions. No browser executable/automation capability was available, so click-through, responsive screenshots, keyboard flows, rich-text interactions and reload persistence remain unverified. The source and built-asset comparisons support preservation but do not replace those checks.

Sandbox observations: normal install initially hit esbuild binary-validation EPERM; dev listening and HTTP access were also blocked. Repeating those actions with escalation succeeded. An initial dev invocation ran after the interrupted install and failed to find Vite; reinstall resolved it. Root script argument forwarding was then corrected and verified. The escalated npm environment warned about esbuild install-script approval policy; no repository policy or global setting was changed. The successful install reported zero vulnerabilities, but this offline result is not a current security audit.

## Existing technical debt and next review

- The optional-field `Entry` schema permits invalid kind/field combinations. Tighten domain types only alongside compatibility tests and reviewed data migration.
- Stored JSON has no runtime validation or migration. Malformed or incompatible payloads can fail rendering; parsing failure falls back to sample data and subsequent persistence can overwrite the original. Plan backup/recovery before hardening this boundary.
- React Context broadcasts whole-state changes, and localStorage serialises the whole planner on each data update, including notebook input. No cross-tab synchronisation or server backup exists.
- `today` is computed once at module load, so a tab left open across midnight retains its original “today”.
- Recurrence is simple local-date logic: monthly occurrences on the 31st skip shorter months; no exceptions, end dates or timezone policy. Some domain views use exact dates while the central schedule uses recurrence. Preserve until semantics are agreed.
- Completion editing and immediate-child deletion are coupled to the broad record model. Add regression coverage before changing them.
- Notebook uses deprecated `document.execCommand` and restores HTML through `innerHTML`. Text-only paste helps but is not HTML sanitisation; define a sanitised rich-text strategy before accepting imported or remote content.
- Shared dialog labels use a fixed ID, which needs review if simultaneous dialogs are allowed. A full keyboard, screen-reader and responsive accessibility review remains pending.
- British dates, GBP and fixed default check-in metrics remain prototype assumptions. There is no account, network API, authentication, user isolation or backend testing yet.
- Dense original formatting is retained to avoid mixing functional rewrites with migration. Adopt formatting/lint tooling in a focused follow-up if desired.

Before accepting Stage 1, run a browser smoke review on the same origin/profile as existing data: all nine sections; create/edit/delete entries and parents; category entry; recurrence and routine step history; task carry-over; meal copying; notebook formatting/save/reload; money periods/bills; search/reminders; theme; hash navigation; mobile-width layouts and keyboard dialogs. Keep a backup of valuable local data before any future migration.

After Stage 1 review, begin Stage 2 as a separate assignment. Prioritise API authentication/user isolation and an explicit local-data migration strategy before connecting domain data.
