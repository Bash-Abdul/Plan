# ADR 0008 — Account data and ingress controls

**Status** Accepted for application code. The production ingress policy and operational retention periods remain proposals.

## Decision

Expose an authenticated, owner-scoped JSON export with explicit collection and payload bounds. Use a password recheck and explicit confirmation for account deletion. Delete through the account repository in one transaction with current ownership and active-job checks. Session state, canonical planner data and device registrations are included in the cascade. Keep the existing expected-account check independently of session authentication.

Retain process-local account and authentication limits for a single API replica. Use the TCP peer for local authentication limits and distrust proxy headers at the application boundary. Evaluate per-client upstream limits against the ingress provider before a public release. Exact trusted web origins and a same-site HTTPS boundary remain mandatory.

## Alternatives and trade-offs

A background archive pipeline can support larger accounts but adds temporary sensitive storage and download lifecycle controls. Start with bounded synchronous exports and define a paged or streamed extension before the limit becomes common. Password reauthentication avoids a new recovery or verification flow. It does add an extra step to deletion. Jobs already accepted by external providers remain outside the transaction.

Distributed application rate limits would add infrastructure, and trusting arbitrary forwarding headers would weaken attribution. An explicitly reviewed gateway can supply per-client limits while the API continues to treat forwarded IP data as untrusted. Revisit the topology before adding replicas or when shared-peer limits affect legitimate sign-ins. The first production ingress must also demonstrate CORS, cookie flags, browser CSP and probes for the chosen host.
