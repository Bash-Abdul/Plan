# Stage 2 backend foundation

The Stage 1 workspace contained one strict TypeScript web application. Its baseline type check and production build passed and Stage 1 was approved following manual frontend verification. Stage 2 added a standalone API under `apps/api`. There are no planner-domain tables or frontend API calls. Browser data remains in `dayfold-planner-v2`.

## Architecture and database

NestJS 11 runs on Express. The environment module validates configuration before startup. The database module owns Prisma 7 with the PostgreSQL driver adapter and disconnects on shutdown. The auth module adapts bounded raw Express requests to Better Auth’s Fetch handler ahead of Nest’s JSON parser. The installed middleware stack was checked against the real PostgreSQL HTTP integration tests. The users module owns settings and resolves the acting user through a session guard. Health endpoints are public. The initial migration creates auth tables and the two workspace settings tables. See the [Prisma 7 upgrade guide](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7) and [Better Auth Prisma adapter guide](https://better-auth.com/docs/adapters/prisma).

Reads return defaults without inserting rows. Onboarding materialises missing defaults and sets the first completion timestamp transactionally. Edits already saved before onboarding are preserved. Preference edits use a user-keyed upsert. Module updates validate the complete set before writing, and replacements write all eight settings in one transaction in stable lock order. Domain data and auth permissions are independent of workspace visibility.

## Development and deployment

Follow README.md to configure the local Compose database or use a local PostgreSQL 18 installation. The API loads `apps/api/.env` when launched through its workspace scripts. Environment variables supplied by the process take precedence.

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production`. Defaults to development. |
| `PORT` | API listener port. Defaults to 3000. |
| `DATABASE_URL` | PostgreSQL connection URL for the API and Prisma CLI. |
| `BETTER_AUTH_URL` | Exact public API origin with no path or trailing slash. Production requires HTTPS. |
| `BETTER_AUTH_SECRET` | At least 32 characters. Generate a random value and store it as a secret. |
| `WEB_ORIGINS` | Comma-separated exact browser origins. Production requires HTTPS. |
| `API_BODY_LIMIT_BYTES` | Request body limit for Nest and Better Auth. Defaults to 32768 bytes and accepts 1024 through 1048576. |
| `LOG_LEVEL` | Pino level. Defaults to info, or silent for tests. |
| `TEST_DATABASE_URL` | Dedicated local PostgreSQL database ending in `_test`, used only by integration tests. |

Deploy the API independently with `npm ci` and `npm run build -w @dayfold/api`. Run `npm run db:deploy` as a release step against the intended database, then `npm run start -w @dayfold/api`. The build needs no live database. Use `npm run db:migrate -- --name <name>` when authoring a migration against a development database. CLI generation, migrations and deploy are deliberately distinct from API startup.

## Endpoints

All paths below are relative to `/api/v1`. Development OpenAPI is at `/api/v1/docs` and `/api/v1/docs-json`. Better Auth preserves its native success and expected protocol errors. Transport rejections and unexpected server errors share the Nest error envelope. Nest errors return `statusCode`, `message`, and `requestId`. Every request gets an `X-Request-Id`. Pino request logs omit raw URLs, headers, bodies and raw exceptions. Unexpected errors log an allowlisted error class and safe Prisma error code when available. Better Auth warnings and errors go through the same Pino logger with safe metadata only. Auth rate-limit responses are logged with a request ID.

| Method and path | Request and result |
| --- | --- |
| GET `/health/live` | Process liveness. |
| GET `/health/ready` | Database probe. Returns 503 when PostgreSQL is unavailable. |
| POST `/auth/sign-up/email` | JSON `name`, `email`, `password`. Minimum password length is 12. |
| POST `/auth/sign-in/email` | JSON `email`, `password`. Issues a database-backed session. |
| GET `/auth/get-session` | Better Auth session and user for the supplied credentials. |
| POST `/auth/sign-out` | Invalidates the supplied session. |
| GET `/users/me` | Signed-in user's ID, name, email and email verification state. |
| GET `/users/me/preferences` | Settings and nullable onboarding completion timestamp. |
| PATCH `/users/me/preferences` | Any subset of `timezone`, `locale`, `currency`, `theme`, `firstDayOfWeek`. |
| PUT `/users/me/onboarding` | Records onboarding completion once and returns preferences. No body required. |
| GET `/users/me/modules` | The ordered `modules` array. |
| PUT `/users/me/modules` | Replace the full `modules` array. Use each stable ID once, with `enabled` and optional `displayLabel`. |

The stable IDs in default order are `tasks`, `calendar`, `groceries`, `self-care`, `fitness`, `notebook`, `money`, and `rules`. Send all eight on PUT, including disabled modules. Array order sets navigation order. A null or omitted label restores the default name. A non-null label is trimmed, normalised to NFC, and must contain visible text within 60 characters without control or bidi override characters. Today has no module ID. Preferences accept named IANA timezones, BCP 47 locale tags, currencies supported by the runtime, `system`/`light`/`dark` themes and weekdays from 0 (Sunday) to 6 (Saturday). Onboarding time is read-only via the preferences endpoint.

## Sessions, cookies and origins

Web clients should use credentialed requests and Better Auth's HTTP-only session cookie. Deploy web and API on the same site over HTTPS for the default SameSite=Lax cookie policy. API CORS allows credentials only for configured exact origins, and Better Auth uses the same trusted origin list. Cookie-authenticated writes to the users API need a trusted Origin. Set the API URL to its actual public origin and configure the frontend origin separately. Production enables secure cookies.

Native clients can send the signed Better Auth session token from the `Set-Auth-Token` response header as `Authorization: Bearer <token>`. Store it in platform secure storage. Browser clients should use cookies and avoid copying bearer tokens to browser storage. Both mechanisms refer to the same database sessions and logout invalidates the active session. A request carrying both a Cookie and Authorization header is rejected. Native bearer writes may omit Origin. Any Origin supplied on a protected write must be trusted. See the [Better Auth bearer guide](https://better-auth.com/docs/plugins/bearer).

## Production work

Email verification, password recovery, email delivery, account lifecycle controls and any social sign-in need separate implementation. Better Auth rate limits use in-memory buckets and the connection socket address. The server overwrites the internal IP header before calling Better Auth and does not trust client-supplied forwarding headers. Behind a proxy, users can share a rate-limit bucket until the deployment establishes trusted client IP handling. Configure edge-level limits and a trusted proxy policy before a multi-instance or proxied release. Also configure TLS, database backups, operations monitoring, secret rotation and database permissions. The product and architecture docs cover the future frontend integration and user-approved local data import.

## Initial Stage 2 verification

- Clean npm install, strict type checks and production builds passed for both workspaces on Node 24.21.0 and npm 11.19.0. Frontend source and direct dependency versions match the Stage 1 baseline, and the built JavaScript, CSS and mascot hashes match.
- The initial migration applied to a fresh PostgreSQL 18 test cluster. A repeat deploy reported no pending migrations.
- All six Jest tests passed. Supertest verified startup, liveness and readiness, unauthenticated requests, registration, failed and successful login, cookie and signed bearer sessions, logout invalidation, preferences, onboarding idempotence, module validation and persistence, and isolation across users.
- The combined development command served both web and API over HTTP. Swagger UI and the OpenAPI document served successfully. After the isolated database stopped, readiness returned 503 and liveness still returned 200.
- Compose YAML parsed. Docker Desktop lacked WSL integration, so PostgreSQL verification used native PostgreSQL 18 and the Compose container was not started here.
- The production dependency audit reported zero findings. The root override pins Prisma configuration's Effect dependency to the patched 3.22.6 release. The full audit still reported 18 moderate findings in development dependencies.

Changes stop at the backend foundation. Frontend onboarding, navigation changes, Today filtering, and LocalStorage import are future work.

## Engineering review verification

The review separated dependency wiring, controllers, services, auth policies, environment parsing, and HTTP infrastructure. ESLint 10 and Prettier are configured at the root. The supported ESLint release raises the Node 22 minimum to 22.13. Node 24 is the recommended development version.

Clean installation, API lint and formatting checks, both workspace type checks and builds, and all 15 Jest tests passed. Tests used the isolated PostgreSQL 18 cluster and covered read-only defaults, idempotent onboarding, concurrent full-list replacement, ownership, cookie and bearer auth, mixed credentials, CORS, forwarded-header spoofing, malformed JSON, oversized bodies and safe correlated server errors. The deployment command reported no pending database migrations. The compiled API started, served health and development OpenAPI, and rejected invalid environment configuration at startup. The frontend build hashes still match Stage 1.

The production dependency audit reported zero findings. The full install still reports 18 moderate findings in development dependencies. Proxy-specific client IP handling and deployment-wide rate limiting remain production work. Docker Compose was not started in this environment.
