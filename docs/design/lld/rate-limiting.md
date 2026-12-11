# Rate limiting and proxy boundary

Better Auth owns IP-based throttling for registration and auth endpoints. Recovery and verification resend allow three requests per minute per socket peer. Password reset allows five. Nest applies separate per-account limits after authentication for reminder creation, notifications, standard reads and writes. Failed authentication remains within the Better Auth boundary. 429 responses include safe request correlation and a retry delay where available.

The application trusts the TCP peer and strips client-supplied address headers before passing authentication requests to Better Auth. Process-local counters reset at restart and are independent per replica. Production needs an explicitly trusted ingress and distributed limits there before public exposure, including unauthenticated traffic and account enumeration monitoring. Forwarded address headers do not establish proxy trust by themselves.
