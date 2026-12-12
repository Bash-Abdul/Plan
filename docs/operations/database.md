# PostgreSQL operation and recovery

## Roles and connections

Use a direct PostgreSQL connection for Prisma and pg-boss. Budget the configured Prisma and queue pools for every API and worker process, plus administration, migration and any dedicated queue listener connections. The defaults allocate up to 8 Prisma and 4 pool connections per process. Reserve headroom before increasing either replica count or worker concurrency. Validate private networking, TLS verification and any provider pooler in staging. Transaction pooling is outside the verified topology.

- The release role owns the application and queue schemas. It applies Prisma migrations and runs `npm run db:prepare:queues` once before starting the release.
- The runtime roles need CONNECT and schema USAGE, DML on their application and queue tables, sequence privileges where applicable, and execution of the queue functions used by their version. Account deletion also requires DELETE on the queue job table. Validate grants with the actual provider and installed pg-boss version.
- Keep the restore and backup role separate. Give the scheduled backup identity read-only rights on the covered schemas. Store the credential alongside the backup job and keep it out of the app runtime.

For operational diagnostics start with `pg_isready`, `pg_stat_activity` grouped by application and state, and indexed queue statistics. Use `EXPLAIN (ANALYZE, BUFFERS)` for representative read queries in staging. On a potentially expensive query use plain `EXPLAIN` first. A pending migration, an exhausted connection pool and a database outage require different responses.

## Migration and rollback

1. Build the immutable revision and record the current migration and queue schema versions.
2. Take a recovery point and verify access to the previous artifact. Pause release overlap while applying schema changes.
3. Run `npm run db:deploy` and `npm run db:prepare:queues` with the release role. Review failures before replacing any process.
4. Start the API, then the worker from the same artifact. Verify both and run authenticated smoke checks. Publish the static web build last.
5. Roll back application code only when it supports the installed schema. Recover a failed database migration by inspecting its transaction and migration table. A restore into a fresh service or a forward repair requires incident-lead approval.

## Backup and restore drill

Target an initial 24-hour recovery point and a four-hour recovery time. These are objectives to test in staging. Use managed PITR when the approved tier supports it, plus daily encrypted logical backups in separately controlled storage. Retain daily logical copies for 14 days as a proposal. Configure restricted access, access logs and a tested key recovery procedure before storing production data. Regularly restore to a separate database.

Run `bash scripts/backup-drill.sh` after the API build for an isolated synthetic drill. It applies the Stage 4B baseline first, seeds representative data, runs the current migrations, dumps the database, restores into a separate database and compares app and queue records. The local scratch dump contains synthetic data and is protected by the temporary directory and file permissions. Provider encryption, upload and PITR are separate staging checks.

For incident recovery, create an isolated destination. Use capture email and leave push disabled. Check authentication and planner data before considering cutover. Review queued and active deliveries for age, source state and provider acceptance. Use reconciliation to rebuild fresh work. Replaying old jobs can duplicate external notifications. Confirm infrastructure isolation before any worker starts, and reconfirm consent, endpoints and provider configuration before opening traffic.

The queue release command sets both the waiting-job and completed-job retention defaults for new jobs, including queues from older releases. The default is seven days. Existing jobs keep their stored retention windows. Re-run the controlled release command when changing the queue retention setting.
