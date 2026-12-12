# Roadmap

## Stage 1 — Frontend foundation

Implemented and checked: inspect prototype; record passing baseline; move web into npm workspaces; separate domain screens and shared context/UI; preserve existing model, persistence, assets and styles; add root dev/check/build/preview commands and project instructions. See [verification evidence and limits](STAGE-1.md). Stage 1 was approved after manual frontend verification.

## Stage 2 — Backend foundation

Implemented the standalone NestJS API, PostgreSQL/Prisma, Better Auth, validation, health checks, logging, development OpenAPI, and unit and integration tests. Added per-user preferences, ordered optional modules and onboarding completion. See the Stage 2 guide for verification and outstanding production work.

## Stage 3A — Frontend account and workspace foundation

Browser routing, cookie authentication, onboarding, account preferences and workspace module settings are integrated with the Stage 2 API. Planner domains are read-only previews. Legacy browser payloads are left untouched. See the Stage 3A verification record.

## Stage 3B — Core domains

Tasks, Calendar, commitments, habits, routines and dated recurrence use authenticated APIs and PostgreSQL. Today aggregates enabled domains. Application persistence runs through domain repositories. See the [Stage 3B engineering review](STAGE-3B.md).

## Stage 3C — Communication and asynchronous infrastructure

PostgreSQL-backed jobs, an independent worker, account-security email, planner reminders, a persistent inbox, signed delivery webhooks and application rate limits. See [Stage 3C](STAGE-3C.md).

## Stage 4 — Product domains

Groceries, Self-care activities and check-ins, Fitness, Notebook and Money are now connected to PostgreSQL. Today combines scheduled meals, workout plans and check-ins with its existing planner projections. See the [Stage 4 engineering review](STAGE-4.md).

## Stage 4B — Unified planning and proactive assistance

Unified scheduling, deterministic assistance, briefings, Today insights and opt-in email and Web Push are tracked in the [Stage 4B engineering review](STAGE-4B-ASSISTANCE.md).

## Stage 5A — Production readiness

Portable release configuration, security and privacy, database recovery, worker monitoring, accessibility, and release checks are recorded in the [Stage 5A engineering review](STAGE-5A-PRODUCTION-READINESS.md).

## Stage 5B — Approved infrastructure and staged release

Provider approval, staging and production domains, live communications testing, managed database recovery and release approval are separate milestones.

## Stage 6 — Mobile (not started)

Introduce an Expo/React Native/TypeScript application consuming the existing API.

Stage 5A stops for review before provider approval or Stage 5B.
