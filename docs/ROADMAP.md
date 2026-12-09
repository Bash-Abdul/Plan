# Roadmap

## Stage 1 — Frontend foundation

Implemented and checked: inspect prototype; record passing baseline; move web into npm workspaces; separate domain screens and shared context/UI; preserve existing model, persistence, assets and styles; add root dev/check/build/preview commands and project instructions. See [verification evidence and limits](STAGE-1.md). Interactive browser regression remains a review item; full production readiness is not claimed.

## Stage 2 — Backend foundation (not started)

Scaffold independent NestJS 11 API; configure PostgreSQL and Prisma 7; establish Better Auth and user isolation; configure runtime validation, error handling, structured logging and environment management; add unit/integration testing and OpenAPI infrastructure. Review authentication and local-data migration before integration.

## Stage 3 — Core domains (not started)

Deliver database models, business logic, endpoints and frontend integration incrementally for tasks, calendar, routines, recurrence, completion tracking and Today aggregation. Introduce TanStack Query and concrete shared contracts when required.

## Stage 4 — Remaining domains (not started)

Integrate groceries, fitness, self-care, notebook, money and rules end-to-end.

## Stage 5 — Production release (not started)

Complete integration testing, accessibility, security, deployment configuration and operational readiness.

## Stage 6 — Mobile (not started)

Introduce an Expo/React Native/TypeScript application consuming the existing API.

Stop after Stage 1 for review. No API, database, mobile scaffold or contracts package has been created.
