# Dayfold agent instructions

Read README.md and docs/{PRODUCT,ARCHITECTURE,ROADMAP,STAGE-1}.md before substantive changes. This repository is an npm workspaces monorepo. Install from the root with npm ci; use the root package-lock.json. Web lives in apps/web and builds independently. Do not edit generated dist or node_modules.

Preserve the existing design, typography, colours, mascot, layouts, user experience and functionality. Do not substitute a generic dashboard or add product features during foundation work. Make incremental, reviewable changes; ask before significant behaviour changes or irreversible architecture decisions.

Keep domain components, hooks, types, utilities and future integrations in their feature directory. Shared UI and the planner compatibility model live in src/shared. Keep business logic separate from presentation when there is a concrete need. Avoid unnecessary abstractions, dependencies and file fragmentation. Use strict TypeScript and meaningful explicit types; avoid any and unsafe assertions. Do not rewrite working functionality just to reformat it.

Preserve localStorage key dayfold-planner-v2, JSON shape, recurrence rules, completion keys and parent relationships unless a separately reviewed migration is required. Never silently overwrite existing data as part of migration. Preserve CSS import order and assets. Today must aggregate domain records without duplicating them.

Run npm run check and npm run build from the root after changes. Verify npm ci after dependency/workspace changes. Verify development startup after config changes. For UI/state/persistence changes, exercise relevant browser workflows and reload persistence, and record what could not be checked. Add meaningful regression tests when risk warrants them; do not add tests that merely mirror implementation. Document existing failures before making changes and keep docs consistent with observed results. Never claim unperformed verification.

The authorised foundation stage stops at Stage 1. Do not scaffold API, database, mobile or speculative contracts packages without a subsequent assignment. Planned stack: independent NestJS 11 API, PostgreSQL, Prisma 7, Better Auth; future Expo mobile. Do not share Prisma persistence models with frontends. Add TanStack Query only when backend integration begins. Avoid microservices, Redis, event buses and unnecessary infrastructure.
