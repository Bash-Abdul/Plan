# Dayfold operations

## Local and release setup

Use Node 24, `npm ci`, PostgreSQL 18 and the example environment files. [Development setup](../../README.md) covers local credentials, migration and API and worker startup. Use a separate loopback database ending in `_test` with capture transports for verification.

A production release needs an approved same-site app/API domain pair, HTTPS-only origins, a verified email sender and signed webhook destination, strong Better Auth secret, private database connection, reviewed ingress, monitoring and backup access. Generate the Better Auth key with `openssl rand -hex 32` and store it in the deployment secret manager. Generate a VAPID pair separately and use the same values on the API and worker. Set `VITE_API_ORIGIN` to the public API origin at web build time. [Environment template](../../apps/api/.env.production.example) · [Topology proposal](../adr/0007-portable-production-topology.md)

Build the API/worker image and web artifacts from one revision. Inspect configuration and backup availability before migration. Run `npm run db:deploy` then `npm run db:prepare:queues` once with release credentials. Use runtime credentials for the persistent API and worker. Verify their health independently before publishing the frontend. Check HTTPS, credentialed CORS, cookie flags, security headers, account operations, SPA direct navigation, a synthetic reminder and webhook reconciliation. Later controlled provider smoke tests need approval and explicitly consenting recipients. [Database release and rollback](database.md)

## API and database availability

| Symptom | Read-only diagnostics | Recovery and escalation |
| --- | --- | --- |
| Public API unavailable | Check frontend reachability, API liveness and readiness, then HTTP status, latency and request IDs in Pino logs. Compare with the last release. | Restore the last compatible API revision if a release introduced failures. Consider retaining the newer additive schema. Escalate if readiness keeps failing or data integrity is uncertain. |
| Database probe fails | Check database process, network, certificate and role status. Compare pool caps, connection count and wait time. Inspect server logs through approved access. | Restore connectivity or runtime credentials. Pause rollout before restarting multiple clients. If backup recovery is needed, follow the isolated restore drill. |
| Worker unhealthy | Check its local live and ready endpoints, startup logs and latest sample. Confirm the scheduler and queue schema exist. Check database readiness first. | Restart the worker once after dependencies recover. Stop repeated restarts and escalate if jobs continue to expire or readiness stays unavailable. |
| Queue backlog grows | Compare ready, deferred, active and failed counts, oldest ready age, process CPU and memory, and job durations. Review failed jobs by queue and safe error class. | Fix the dependency or deployment underlying retries. Resume the worker and watch age decline. Avoid bulk requeue or deleting job rows because delivery may already have crossed the provider boundary. |
| Time-sensitive assistance delayed | Compare eligibility time, dispatch creation, job delay and delivery outcome. Confirm account consent, quiet hours, module visibility and source state through approved support access. | Let bounded reconciliation recover missed work. Escalate if eligible work ages past the service target while providers and PostgreSQL are healthy. |

Start with alerts after three consecutive one-minute checks for failed readiness or missing worker samples. Review 5xx rates above 2% over five minutes with at least 50 requests. Investigate ready jobs older than two minutes or increasing across three samples. Review memory above 80% of the service limit sustained for ten minutes. These are initial thresholds to tune after staging. The worker readiness probe checks PostgreSQL. Provider errors are tracked separately. Use the process dashboard for API memory and CPU, and log aggregation for error rates and request percentiles.

## Communications

| Symptom | Read-only diagnostics | Recovery and escalation |
| --- | --- | --- |
| Email missing, bouncing or suppressed | Check consent, verified recipient, dispatch outcome and provider webhook reconciliation by opaque identifier. Verify sender and webhook deployment settings. | Recover credentials or DNS if broken. Preserve bounce and complaint suppression. Escalate an accepted send with no outcome before manually resending. |
| Web Push missing | Verify consent, browser permission, active root-scoped service worker and current device registration. Check transient and permanent send outcomes and VAPID pair age. | Resubscribe the affected device after recovering key or browser state. Preserve other devices. Escalate sustained provider failures or possible account-crossing delivery. |
| Secret compromise or scheduled rotation | Identify affected service, key and dependent sessions or subscriptions. Check access history through approved channels. | Rotate provider keys with a controlled overlap where supported, then verify and revoke the old key. Better Auth secret rotation can invalidate sessions and existing unsubscribe links. VAPID rotation requires devices to resubscribe. |
| Account deletion fails | Use a request ID to check safe error classes and database health. Never request the user's password or run direct cleanup from support notes. | Retry through the authenticated workflow once dependencies recover. Escalate if an expected account or queue state is inconsistent. |
| Suspected security incident | Preserve redacted request and provider event evidence. Record the time window, affected boundary and safe identifiers. | Restrict ingress or pause worker delivery where warranted, rotate exposed secrets and escalate to the service owner. Use approved incident procedures before restoring, purging, replaying or contacting affected users. |

### Provider verification before release

- Resend. Verify sender DNS, SPF, DKIM and DMARC with the approved domain. Configure the signed callback path and confirm delivered, rejected, duplicate and out-of-order callbacks. Check bounce/complaint suppression, private and detailed email modes, scoped one-click unsubscribe and access to essential account recovery.
- Web Push. Use a test account and explicitly permitted device. Test receipt with the application closed, notification click routing, consent changes, two devices, a revoked permission, a permanent endpoint failure and a service-worker update. Repeat sign-out and account switching on a shared browser, and inspect a lock-screen notification for generic content. Cover Chromium desktop and Android, Firefox, modern Safari and a supported installed iOS Home Screen app. Keep VAPID secrets outside build artifacts and client logs.
- Recovered systems. Isolate restored credentials and endpoints before allowing workers to start. Reconcile queued sends with user consent, current source state and provider receipts first. [Restore procedure](database.md)

### Staging edge policy

Require HTTPS and enforce precise browser origins. Verify that API errors retain the documented security headers through the edge. Set the SPA host security headers separately. A staged CSP should permit only the approved API in `connect-src`, same-origin scripts and service worker, and the bundled fonts and images. Allow inline styles required by dynamic controls through a narrow style policy and test it under report-only before enforcement. Keep credentialed API traffic and planner JSON out of CDN caches. Verify that the gateway strips arbitrary client IP headers before applying its own client limits. Keep worker probes private and avoid exposing request paths containing unsubscribe tokens in edge access logs.
