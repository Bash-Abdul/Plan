# Dayfold agent instructions

Read README.md and docs/{PRODUCT,ARCHITECTURE,ROADMAP,STAGE-1,STAGE-2,STAGE-3A,STAGE-3B,STAGE-3C,STAGE-4,STAGE-4B-ASSISTANCE}.md before substantive changes. This repository is an npm workspaces monorepo. Install from the root with npm ci; use the root package-lock.json. Web lives in apps/web and builds independently. Do not edit generated dist or node_modules.

Preserve the existing design, typography, colours, mascot, layouts, user experience and functionality. Do not substitute a generic dashboard or add product features during foundation work. Make incremental, reviewable changes; ask before significant behaviour changes or irreversible architecture decisions.

Keep domain components, hooks, types, utilities and future integrations in their feature directory. Shared UI and the planner compatibility model live in src/shared. Keep business logic separate from presentation when there is a concrete need. Avoid unnecessary abstractions, dependencies and file fragmentation. Use strict TypeScript and meaningful explicit types; avoid any and unsafe assertions. Do not rewrite working functionality just to reformat it.

Leave any legacy LocalStorage payload under dayfold-planner-v2 untouched. Reading it requires a separately authorised recovery or migration. Never silently overwrite, import or associate legacy data with an account. Preserve CSS import order and assets. Today must aggregate domain records without duplicating them.

Run npm run check and npm run build from the root after changes. Verify npm ci after dependency/workspace changes. Verify development startup after config changes. For UI/state/persistence changes, exercise relevant browser workflows and reload persistence, and record what could not be checked. Add meaningful regression tests when risk warrants them; do not add tests that merely mirror implementation. Document existing failures before making changes and keep docs consistent with observed results. Never claim unperformed verification.

The authorised work includes Stage 5A and stops for review before provider approval or Stage 5B. Use the independently deployable NestJS API under apps/api with Prisma 7, PostgreSQL and Better Auth. Run database tests only with a separate local test database. Do not share Prisma persistence models with clients. Use TanStack Query for frontend server state. Reuse the PostgreSQL-backed queue and independent worker for reminder and assistance delivery. Avoid microservices, Redis, event buses and speculative packages.

Today is permanent. Module visibility, ordering and labels are account preferences keyed by stable IDs. Keep NestJS modules static and domain records in their respective domains. Always enforce backend ownership. Disabling a module must preserve its records and completion history. Filter Today schedules, summaries and completion counts by enabled modules. Review reminder delivery and historical reporting semantics before implementing them.


## Backend engineering conventions

- Keep the API a domain-based modular monolith. Use Nest dependency injection and lifecycle hooks, prefer composition, and avoid circular dependencies. Keep modules focused on wiring. Put HTTP concerns in controllers, business rules and ownership in services, validation in DTOs, and authentication in guards. All application persistence must use domain repositories. Services decide which operations run atomically and repositories execute those transactions. Application services and controllers must not import Prisma or inject the database provider. The Better Auth adapter, database lifecycle and readiness probe retain infrastructure access. Keep repositories domain-specific and avoid generic CRUD or base repositories.
- Use kebab-case filenames, PascalCase types and classes, camelCase functions and variables, and UPPER_SNAKE_CASE for constants and injection tokens. Preserve NodeNext ESM and relative `.js` imports. Use strict TypeScript, explicit return types at public boundaries, and `private readonly` for injected dependencies. Use type imports except where Nest needs runtime decorator metadata. Keep API response types separate from database models.
- Use the root ESLint and Prettier configuration for backend work. Run `npm run lint` and `npm run format:check` alongside type checks, builds, and relevant tests. Use `npm run format` for the API. Keep UI formatting changes separate from backend work.
- Validate external inputs, derive resource ownership from the authenticated user, and use parameterised database operations. Reject requests that mix cookie and bearer credentials. Keep trusted browser origins explicit. Treat proxy IP headers as untrusted unless an approved deployment policy establishes a trusted network boundary.
- Keep request logs correlated and structured. Log safe operational metadata and error classifications. Exclude request bodies, cookies, credentials, personal data, raw URLs, database error messages and stacks from production request logs. Test observable behaviour with deterministic fixtures and an isolated PostgreSQL database.


## Frontend engineering conventions

- Use React Router Data Mode with a central browser route configuration, nested layouts and lazy routes for domain and secondary page code. Keep URLs tied to stable module identifiers. Provide a production SPA fallback and test direct loads, unknown routes and history navigation.
- Better Auth owns sessions through HTTP-only cookies. PostgreSQL via the domain APIs owns persistence. Keep queries in memory, scope account keys to the authenticated account, pass AbortSignal and the expected account to requests, invalidate affected data and discard private caches when the session changes. React owns drafts and transient UI. Use URL search parameters for shareable filters when supported by the domain. Do not persist app state, query caches or tokens to browser storage.
- Do not ship stand-in persistence for unconnected domains. Retain the existing components as visibly read-only previews or meaningful empty states. Keep rendering, feature API operations and types near their owner. Retire the generic planner model incrementally as domains gain their own APIs.
- Distinguish startup, session restoration, first load, navigation, background refresh and mutation states. Retain rendered data on recoverable background errors. Block duplicate submissions. Normalise API errors, surface request IDs where useful, and give users recovery actions. Do not automatically retry authentication, validation or rate-limit failures.
- Reuse Dayfold typography, colours and controls. Use semantic HTML, labelled inputs, keyboard focus and live announcements. Check responsive layouts, colour contrast and reduced motion. Measure actual bundle chunks before adding budgets or optimisation layers.
- Verify real browser routes, loading and failure states, request cancellation where relevant, backend persistence and account switching. Use the shared ESLint and Prettier rules for new frontend code while keeping unrelated prototype formatting out of feature changes.

Keep Notebook documents in the validated rich-text format with revision-checked writes. Store Money in integer minor units with an explicit currency on every amount. Keep unrelated domain history and the legacy payload intact when schedules, module visibility or workspace preferences change.

Use canonical planner projections for assistance. Keep provider jobs limited to opaque owner or dispatch identifiers. Preserve explicit channel consent, expiry and current ownership checks. Service workers may manage browser push subscriptions and generic notifications without caching planner data.

## Release verification

Use separate release credentials for Prisma migrations and queue provisioning. Keep the production API and worker independently deployable. Verify both against an isolated local database, run browser workflows on built assets with capture delivery, and record provider checks as pending until authorised staging verification. See the [Stage 5A engineering review](docs/STAGE-5A-PRODUCTION-READINESS.md).
