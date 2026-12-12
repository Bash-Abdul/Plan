# Dayfold

A calm, general-purpose personal lifestyle planner. This npm workspaces monorepo contains the planner frontend and a standalone API for accounts, workspace settings and planner domains.

## Development

Use Node.js 22.13+ on Node 22, or Node 24+ (Node 24 LTS recommended) and npm 10+. Verified with Node 24.21.0 and npm 11.19.0.

```sh
npm ci
npm run dev
npm run check
npm run build
npm run preview
```

Run these commands from the repository root. Vite normally serves development on http://localhost:5173 and preview on http://localhost:4173; it selects another port if occupied. Both servers bind to all interfaces, matching the prototype's development behaviour. `check` runs strict TypeScript checking; `build` also runs it before producing `apps/web/dist`. Preview requires a build and is for local verification.

To target only the web app: `npm run build --workspace=@dayfold/web`. You can also run its scripts from `apps/web`. Install dependencies from the root and commit only the root lockfile. The web build is static. Sign-in, settings and planner data require the API. Run `npm run lint` and `npm run format:check` for backend changes. Use `npm run format` to apply the API formatting rules.

## Layout

- `apps/web`: independently buildable React/Vite application.
- `apps/web/src/app`: application shell, navigation and state orchestration.
- `apps/web/src/features`: domain screens, API clients and editors.
- `apps/web/src/shared`: planner model, context and reusable UI.
- `apps/web/src/styles` and `assets`: existing design and mascot.
- `apps/api`: NestJS API, Prisma schema and migrations, and API tests.
- `docs`: product, architecture, roadmap and verification records.

## API development

If your local database and environment files are already set up, run these commands from the repository root:

```sh
npm run db:deploy
npm run dev:all
```

Open http://localhost:5173 for the web app. The API listens on http://localhost:3000 and exposes readiness at `/api/v1/health/ready`.

1. Copy `apps/api/.env.example` to `apps/api/.env`. Generate a secret with `openssl rand -hex 32` and use it as `BETTER_AUTH_SECRET`.
2. Set `DAYFOLD_DB_PASSWORD` in your shell or in the root `.env` for Compose. Use the same password, URL-encoded if necessary, in the API's `DATABASE_URL`.
3. Start PostgreSQL with `docker compose up -d --wait postgres`, then run `npm run db:deploy`. Use `npm run db:migrate` when developing a schema change.
4. Run `npm run dev:api` or `npm run dev:all`. The default API port is 3000 and Swagger is at `/api/v1/docs` in development.

`npm run dev:web` is an alias for the web development server. `npm run check` and `npm run build` run both workspaces. `npm run db:generate` regenerates the Prisma client and `npm run db:deploy` applies committed migrations.

For tests, create a dedicated **local** PostgreSQL database ending in `_test`. Apply migrations to that database using `DATABASE_URL`, then run tests with that URL in `TEST_DATABASE_URL` and your normal development URL in `DATABASE_URL` (or leave `DATABASE_URL` unset):

```sh
DATABASE_URL="$TEST_DATABASE_URL" npm run db:deploy
npm test
```

Export `TEST_DATABASE_URL` before running these commands. Tests reject the same database name as an explicitly configured `DATABASE_URL` and only clean up the accounts they create. See the Stage 2 guide for endpoint examples and deployment configuration.

## Web routing and persistence

The development web app defaults to the API at `http://localhost:3000`. Set `VITE_API_ORIGIN` to override it, and include the web origin in the API’s `WEB_ORIGINS`. Production builds default to a same-origin API under `/api/v1`. Builds targeting a separate origin require `VITE_API_ORIGIN` at build time.

Serve application routes through `index.html` with the static assets at the site root. When hosting the API and web on one origin, route `/api/v1/*` to Nest before applying the SPA fallback. See the Stage 3A guide for hosting and browser test setup.

PostgreSQL stores workspace settings and all eight planner domains. Today reads enabled domains for the selected day. The app leaves existing `dayfold-planner-v2` data in its original browser profile and origin. See the [Stage 4 engineering review](docs/STAGE-4.md).

Calendar and Today use the authenticated [unified schedule projection](docs/design/lld/schedule.md) for dated activities and obligations across enabled modules.

See [Product](docs/PRODUCT.md), [Architecture](docs/ARCHITECTURE.md), [Roadmap](docs/ROADMAP.md), [Stage 2](docs/STAGE-2.md) [Stage 3A](docs/STAGE-3A.md) and [Stage 3B](docs/STAGE-3B.md).

## Reminder worker and email

After applying migrations, run `npm run dev:all` for the web and API. For reminder delivery, build the backend with `npm run build -w @dayfold/api`, then run `npm run start:worker` in a separate terminal. Both processes use the same PostgreSQL database. The worker is required for planner reminder delivery. For production, set the verified Resend sender, API key, trusted web origin and signing secret, and keep the API and worker as separate processes.

The default development provider delivers no real email. API tests use an isolated local PostgreSQL database and capture email in memory. See the [Stage 3C engineering review](docs/STAGE-3C.md) for deployment settings and verification.

### Planner assistance

Use Notifications settings to choose assistance domains, briefing times, quiet hours and opt-in email or browser push. The worker runs scheduled reconciliation and delivery. New accounts begin with Balanced in-app assistance. See the [Stage 4B engineering review](docs/STAGE-4B-ASSISTANCE.md) and [Web Push configuration](docs/design/lld/web-push.md).

## Stage 5A release preparation

Use the [production environment example](apps/api/.env.production.example), [operator runbooks](docs/operations/runbooks.md) and [database procedures](docs/operations/database.md) to prepare an approved staging release. Run `npm run db:deploy` and then `npm run db:prepare:queues` once with release credentials before starting the production API or worker. The [Stage 5A engineering review](docs/STAGE-5A-PRODUCTION-READINESS.md) records local verification and outstanding provider checks.

After building the API, use `TEST_DATABASE_URL` for a separate loopback database and run `bash scripts/verify-browser.sh` for built-app browser workflows. Set `PLAYWRIGHT_BROWSER=firefox` for Firefox. Follow the [browser checklist](docs/operations/browser.md) for accessibility and device verification.
