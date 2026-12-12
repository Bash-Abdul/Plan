# Email, verification and recovery

Better Auth owns verified addresses, token issuance, expiration and reset. Verification links expire after one hour, and reset links expire after 30 minutes. A password reset revokes active sessions. Verification and recovery are independent of planner preferences. Unverified accounts can sign in and use planner and in-app notifications. They must verify to receive planner email.

React Email renders escaped text and trusted link destinations. Resend is the production transport. The capture transport delivers nothing externally. Local development discards messages, and test instances allow access through dependency injection for deterministic assertions. No email addresses, tokens, message bodies or raw request URLs enter application logs or queue payloads. The frontend removes reset tokens from the address bar while holding them in memory during the form.

```mermaid
sequenceDiagram
    participant User
    participant Auth as Better Auth
    participant Email
    User->>Auth: Request password reset
    Auth-->>User: Generic accepted response
    opt Account exists
        Auth->>Auth: Persist short-lived one-time token
        Auth-->>Email: Send account link
        Email-->>User: Deliver reset link
        User->>Auth: Follow link and submit new password
        Auth->>Auth: Spend token and revoke sessions
    end
```

## Unsubscribe and signed outcomes

Manual reminder email and automatic assistance email have separate scopes. The delivery-backed signed link supports a GET confirmation page and a bounded POST with the one-click unsubscribe field. Account verification and password recovery remain independent. Automatic assistance records provider acceptance and consumes the same signed callback ledger as manual reminders. Unsubscribe links depend on the delivery record and signing key lifetime.
