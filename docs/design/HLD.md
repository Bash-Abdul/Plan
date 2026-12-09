# Dayfold high-level design

The React client uses React Router and account-scoped, in-memory TanStack Query. The standalone NestJS modular monolith owns authenticated operations. Better Auth verifies sessions and the account precondition. PostgreSQL holds durable data.

Requests flow from a controller to a domain service, then through a domain repository to Prisma and PostgreSQL. Services choose transaction boundaries. Repositories participate through a shared async-scoped transaction. The auth adapter and health probe are database infrastructure. See [ADR 0001](../adr/0001-mandatory-domain-repositories.md).

Tasks, Calendar, and Rules own their records. Calendar and Today read projections from owning services. Today is a read model and respects timezone and visible modules. No network calls occur between modules. Bound date ranges and collection sizes, scope database queries to the authenticated owner, preserve history, and keep future notification delivery outside request handlers.
