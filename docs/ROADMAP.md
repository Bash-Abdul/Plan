# Roadmap

## Stage 1 — Frontend foundation

Implemented and checked: inspect prototype; record passing baseline; move web into npm workspaces; separate domain screens and shared context/UI; preserve existing model, persistence, assets and styles; add root dev/check/build/preview commands and project instructions. See [verification evidence and limits](STAGE-1.md). Stage 1 was approved after manual frontend verification.

## Stage 2 — Backend foundation

Implemented the standalone NestJS API, PostgreSQL/Prisma, Better Auth, validation, health checks, logging, development OpenAPI, and unit and integration tests. Added per-user preferences, ordered optional modules and onboarding completion. See the Stage 2 guide for verification and outstanding production work.

## Stage 3A — Frontend account and workspace foundation

Browser routing, cookie authentication, onboarding, account preferences and workspace module settings are integrated with the Stage 2 API. Planner domains are read-only previews. Legacy browser payloads are left untouched. See the Stage 3A verification record.

## Stage 3B — Core domains

Tasks, Calendar, commitments, habits, routines and dated recurrence use authenticated APIs and PostgreSQL. Today aggregates enabled domains. Application persistence runs through domain repositories. See the [Stage 3B engineering review](STAGE-3B.md).

## Stage 3C — Communication and asynchronous infrastructure (planned)

Review email delivery, background jobs, scheduling, reminder policy, notifications and deployment-aware rate limiting. Establish delivery and recovery semantics before connecting the Stage 3B domain operations.

## Stage 4 — Remaining domains (not started)

Integrate Groceries, Fitness, Self-care products, Notebook, Money and remaining personal trackers.

## Stage 5 — Production release (not started)

Complete integration testing, accessibility, security, deployment configuration and operational readiness.

## Stage 6 — Mobile (not started)

Introduce an Expo/React Native/TypeScript application consuming the existing API.

Stage 3B stops here for review before Stage 3C.
