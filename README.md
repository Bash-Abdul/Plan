# Dayfold

A calm, general-purpose personal lifestyle planner. This npm workspaces monorepo contains the existing frontend prototype, reorganised for incremental development. Stage 1 adds foundations without changing the product design or introducing a backend.

## Development

Use Node.js 22.12+ (Node 24 LTS recommended) and npm 10+. Verified with Node 24.21.0 and npm 11.19.0.

```sh
npm ci
npm run dev
npm run check
npm run build
npm run preview
```

Run these commands from the repository root. Vite normally serves development on http://localhost:5173 and preview on http://localhost:4173; it selects another port if occupied. Both servers bind to all interfaces, matching the prototype's development behaviour. `check` runs strict TypeScript checking; `build` also runs it before producing `apps/web/dist`. Preview requires a build and is for local verification.

To target only the web app: `npm run build --workspace=@dayfold/web`. You can also run its scripts from `apps/web`. Install dependencies from the root and commit only the root lockfile. No environment variables or external services are needed.

## Layout

- `apps/web`: independently buildable React/Vite application.
- `apps/web/src/app`: application shell, navigation and state orchestration.
- `apps/web/src/features`: domain screens and shared entry editor.
- `apps/web/src/shared`: planner model, context and reusable UI.
- `apps/web/src/styles` and `assets`: existing design and mascot.
- `docs`: product, architecture, roadmap and Stage 1 verification record.

API, mobile and contracts directories are intentionally deferred until needed.

## Local data

Planner data stays in the browser's localStorage under `dayfold-planner-v2`. The key, JSON shape, completion keys and seed behaviour are unchanged. Keep the same browser profile and origin (scheme, hostname and port) to retain access to existing data. Moving source files does not migrate data between origins. There is no account, server backup, sync or user isolation yet. New browsers start with sample data.

See [Product](docs/PRODUCT.md), [Architecture](docs/ARCHITECTURE.md), [Roadmap](docs/ROADMAP.md), and [Stage 1 assessment and verification](docs/STAGE-1.md).
