# Architecture

## Current implementation

An npm workspaces monorepo currently contains one application: `apps/web` (`@dayfold/web`). Root commands delegate to workspaces. One root lockfile fixes the dependency graph. The web app produces static assets and can be deployed independently using `npm ci` and `npm run build --workspace=@dayfold/web` from the root, with `apps/web/dist` as output. Vite keeps the existing relative base (`./`). Deployment hosting is outside Stage 1.

The frontend uses React 19, Vite 6, strict TypeScript, Tailwind CSS 4 through its Vite plugin, Lucide React icons and two existing CSS files. `style.css` loads before `dayfold.css`; this order is part of the design. The PNG mascot is a bundled asset. No dependency upgrades were introduced during the migration.

## Frontend boundaries

- `main.tsx` mounts the application and imports styles.
- `app/App.tsx` owns shell/navigation, selected date, overlays, theme, CRUD and completion actions, and the persistence effect.
- `features/{today,tasks,calendar,groceries,self-care,fitness,notebook,money,rules}` own their screen components. Add domain-specific hooks, types, utilities and API integration here as concrete needs emerge.
- `features/calendar/schedule.tsx` owns the existing schedule projection and row presentation, consumed by Calendar and Today. Tasks also uses its time formatter. This small explicit dependency avoids duplicating existing schedule semantics.
- `features/entry-editor` contains the existing cross-domain editor. It remains shared because its form and record schema are coupled across domains; splitting it prematurely would duplicate behaviour.
- `shared/planner/model.ts` owns the existing persisted types, sample data, date/recurrence/completion helpers and localStorage repository. It remains one cohesive compatibility boundary for now.
- `shared/planner/context.ts` defines the typed planner context, editing/navigation types and guarded hook. Shared UI imports this context, not application shell or domain screens.
- `shared/ui/planner-ui.tsx` contains reusable cards, rows, completion controls, dates, segments, progress and dialogs.

No barrel layers, generic data-access framework, global state library or speculative shared packages are needed. Keep feature code cohesive; extract only where ownership or reuse warrants it.

## State and persistence

React `useState` and Context manage client state. Local screen state covers filters, selection and view modes. URL hashes represent sections; there is no router dependency. A single `Data` object holds entries, categories, date-keyed logs, workout goal, budget and theme. `Entry` is a broad kind-tagged record with optional fields. Parent IDs link shopping items and notebook pages. Completion is stored as `date:index` keys, including separate step indexes for routines.

The repository reads/writes `dayfold-planner-v2`. Valid existing JSON is loaded directly; absent/unreadable storage falls back to sample data. Save failures display the existing warning. Whole-state persistence runs when data changes. Today and Calendar derive projections from those same records; no duplicate storage or API exists.

This format is deliberately unchanged. Future validation/migration must preserve original data before replacement and explicitly test older payloads. Do not change storage keys or reinterpret completion histories as part of unrelated refactors.

## Future boundaries (not implemented)

Introduce `apps/api` as a standalone NestJS 11 application with PostgreSQL, Prisma 7 and Better Auth. Use domain modules, service-owned business logic, controller/service/repository separation where appropriate, runtime validation, consistent errors, structured logging, unit/integration tests and OpenAPI. Establish authentication and user isolation before integrating user data.

Introduce TanStack Query when web/API integration begins. Add `packages/contracts` only for concrete API contract sharing. Keep persistence entities, domain models and public API contracts separate; never export Prisma models to clients. Add React Native/Expo/TypeScript in `apps/mobile` only at Stage 6, consuming the same independent API. Do not add microservices, Redis, event buses or other speculative infrastructure.

## Known debt

See [Stage 1 assessment](STAGE-1.md) for preserved prototype limitations and verification boundaries. Structural separation is a foundation, not a claim that this frontend is production-ready.
