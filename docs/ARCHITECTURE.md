# Architecture

## Current implementation

The npm workspaces monorepo contains `apps/web` and `apps/api`. Root commands delegate to workspaces. One root lockfile fixes the dependency graph. The web app produces static assets and can be deployed independently using `npm ci` and `npm run build --workspace=@dayfold/web` from the root, with `apps/web/dist` as output. The web build uses a root asset base and requires the host to serve the SPA for application routes. The API remains independently deployable.

React 19, Vite, strict TypeScript, Tailwind CSS and Lucide provide the existing UI. Styles load in order from `style.css` and `dayfold.css` to the new workspace styles. The original mascot is bundled with the Today route.

## Frontend routing and state

React Router Data Mode uses `createBrowserRouter`, nested layouts and `Outlet`. Session and onboarding gates wait for query data before redirecting. Today has a permanent route. Optional module routes use stable IDs, and a disabled direct link shows a route-level message. The web release allowlist gates selection, navigation, search and direct routes. Workspace writes preserve the complete settings list, including hidden modules. Workspace settings and planner sections load on demand. Router loading and error boundaries handle navigation and chunk loading, while Query handles server requests. The hosting fallback must serve `index.html` for application routes and preserve real API and asset responses.

Better Auth's HTTP-only cookie is the browser credential. TanStack Query owns in-memory session and account settings. Session checks use `GET /users/me`. Preference and module queries include the account ID in their keys and send an expected-account header. The server validates that precondition against the cookie identity. This prevents a request from a stale tab from being applied to a different account. Client-supplied IDs never determine resource ownership. Cancel and remove account queries on logout or account switch. React state holds drafts, and URL search parameters can hold future shareable filters.

PostgreSQL accessed through the Nest API is the persistent account data source. The frontend does not read or write browser-storage application data. The old `dayfold-planner-v2` payload remains untouched. Future recovery or import needs explicit user authorisation and a reviewed migration plan.

All planner routes use account-scoped domain queries and mutation contracts. Calendar and Today key projections by workspace visibility and timezone. Domain writes invalidate their owning queries and Today, with Tasks also invalidating Calendar. Notebook lazily loads Tiptap and sends validated document JSON with a page revision. The revision precondition rejects stale saves. Draft recovery stays in the editing tab.

## Backend and workspace boundaries

The standalone NestJS 11 modular monolith has configuration, database, auth, users, health, Tasks, Calendar, Rules and routines, Recurrence, Groceries, Self-care check-ins, Fitness, Notebook, Money and Today modules. Prisma 7 uses the PostgreSQL adapter. The users service owns preferences and workspace settings. Controllers handle request DTOs and derive identity through the session guard. The database provider owns the Prisma client through composition and closes it through the Nest lifecycle. Modules wire dependencies. Controllers handle HTTP requests and delegate to services. Services use mandatory domain repositories for all persistence. Transactions are chosen by services and executed through repositories with one shared database context. See [ADR 0001](adr/0001-mandatory-domain-repositories.md). Better Auth owns password hashing, identities and database sessions, with a browser cookie and signed bearer support for native clients. See the Stage 2 guide for setup and verification.

`UserPreference` has one row per account. `WorkspaceModule` has one row per account and stable module ID. The stored order is the submitted array order. Display labels and enabled flags are preferences. NestJS modules remain static capabilities. Each product domain owns its own tables and logic and must enforce ownership independently of module visibility. A preference change never edits domain records. Today is a dashboard and has no module row.

Preferences and modules return defaults before onboarding without writing workspace records. Preferences start at UTC, en-GB, GBP, system theme and Monday, with onboarding incomplete. All eight modules start enabled in the prototype order. Explicit edits persist independently. Completing onboarding fills missing defaults and records the first completion time in a transaction. This keeps onboarding state retryable and preserves choices made before completion. Reordering requires the full list, normalises labels before writing, and uses a transaction with a consistent row lock order. Concurrent replacements use the last committed complete list.

The application factory wires Helmet, request IDs, CORS, bounded body parsers and the exception filter. Auth requests reach Better Auth ahead of Nest's JSON parser through a bridge that preserves the raw bytes within the same size limit. Both HTTP paths reject mixed credentials. Protected cookie writes require a trusted origin. Signed bearer-only requests can omit the origin. Better Auth uses the socket peer for its in-memory rate limiter. Forwarded headers do not establish identity or proxy trust. A shared structured logger records safe error categories, Prisma codes and request correlation without recording raw exceptions or credentials.

Configuration parsing is a small typed boundary with no additional schema library. Tests cover invalid values and verify errors omit environment values. The workspaces use a shared ESLint and Prettier configuration. Nest's decorators retain runtime imports needed for dependency injection and DTO validation. The lint command covers both workspaces. The root format scripts target the API, and new frontend source follows the shared Prettier configuration.

Calendar and Today consume projections from domain services. Today owns no planner tables. Recurrence shares versioned schedules and dated exceptions across Tasks, Calendar, Rules, Self-care activities and recurring bills. Each domain owns its parent records and authorises those operations. Routine steps use stable IDs. See the [high-level design](design/HLD.md) and [recurrence ADR](adr/0002-bounded-occurrences.md).

Groceries owns list items and meal plans. Self-care uses the Rules series for activities and routines, with daily observations and product inventory kept in separate account-scoped tables. Today edits daily observations through single-metric patches. Fitness stores workout plans and independent log snapshots. Notebook uses an allowlisted ProseMirror JSON document and indexed parent associations. Money stores integer minor units with a currency on each record, and records paid bills as dated snapshots. Fitness progress and financial totals are independent of the display limit. See the [Stage 4 data ADR](adr/0004-stage-4-domain-data.md).

## Background delivery

The Stage 4B schedule service composes bounded projections from the owning domain services. It carries separate time and deadline semantics and does not own planner tables. Calendar filters the projection locally and schedule queries are invalidated by canonical writes. See [ADR 0005](adr/0005-unified-read-schedule.md).

Stage 3C uses pg-boss in the same PostgreSQL database and a separate Nest worker process. Domain repositories persist reminder definitions and deliveries. Transactional enqueue couples durable work to delivery writes. The worker rechecks source state before writing account-owned inbox rows or delivering email. Better Auth retains ownership of verification and password reset. Resend webhooks are signed and stored as a minimal delivery ledger. See [ADR 0003](adr/0003-postgres-jobs-and-email.md).

## Future integration

Add `packages/contracts` only for concrete API contract sharing. Keep persistence entities, domain models and public API contracts separate; never export Prisma models to clients. Add React Native/Expo/TypeScript in `apps/mobile` only at Stage 6, consuming the same independent API. Do not add microservices, Redis, event buses or other speculative infrastructure.

The web API client uses an environment-configured origin and credentialed requests. Mobile can later use Better Auth’s signed session token with platform secure storage and the same API.

Before importing LocalStorage data, provide a user-initiated export and a preview of what will transfer. Keep the original payload and preserve dates, recurrence, parent links and per-occurrence/step completion history. Map records through domain-specific validators into the signed-in account. Make imports retryable without duplicates and distinguish confirmed user records from sample data. The prototype has no reliable sample provenance marker, so require user selection or confirmation rather than classifying records by their titles.

## Known debt

See [Stage 1 assessment](STAGE-1.md) for preserved prototype limitations and verification boundaries. Structural separation is a foundation, not a claim that this frontend is production-ready.

Assistance reuses the same worker and PostgreSQL-backed queue. The policy engine evaluates account-scoped projections and generates briefings, inbox notices and transient Today insights. External delivery uses a separate channel reservation keyed by account and reporting period or occurrence. Provider calls revalidate current consent and source state. See [assistance delivery](design/lld/assistance-delivery.md).

The browser push transport uses VAPID and a narrow browser-provider allowlist. The service worker can display generic alerts after an authenticated owner check. Opening a notification checks ownership again and navigates only to Dayfold planner routes. See [ADR 0006](adr/0006-deterministic-assistance-delivery.md) and [Web Push lifecycle](design/lld/web-push.md).

## Production readiness

The proposed topology uses static web hosting, one persistent API, one persistent worker and private PostgreSQL. The release provisions schemas and queues once. Runtime services verify readiness independently. Same-site HTTPS origins and explicit CORS protect credentialed browser requests. Forwarded headers remain untrusted. [Production topology](adr/0007-portable-production-topology.md)

Account export and deletion use an owner-scoped repository and an explicit reauthentication step for deletion. Worker jobs revalidate account and delivery state before external sends. The delivery ledger is used for retry safety and webhook reconciliation. [Account data and ingress decision](adr/0008-account-data-and-ingress.md) · [Technical privacy inventory](operations/privacy.md)

## V2 My Life presentation preferences

The Users module persists an ordered list of visible My Life cards on the existing preference row, through a dedicated account-scoped controller, service and repository path. The additive migration supplies the default order without changing existing module flags, assistance preferences or domain records. No worker or projection reads this presentation preference. Changing eligibility continues through the existing module configuration. [My Life design and audit](design/v2/MY-LIFE.md)
