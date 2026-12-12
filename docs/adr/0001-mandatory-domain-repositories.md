# ADR 0001 — Mandatory domain repositories

Accepted for Stage 3B. Controllers call application services. Services decide business rules, ownership and transaction boundaries. Domain repositories own Prisma access, relational queries and mapping. The database lifecycle, auth adapter and readiness probe remain infrastructure.

For Stage 2, direct Prisma access in the users service reduced initial ceremony. Moving those queries into one users repository now gives the application a clear boundary for independent domain tests and keeps persistence details out of business code. A generic CRUD repository would hide domain intent. A full Unit of Work would introduce more infrastructure than these operations need.

Repository methods execute service-selected transactions through the database provider. An async-scoped transaction context allows participating repositories to share one Prisma transaction without handing its client to services. Await all transaction work before returning. Nested calls join the outer transaction.
