# Web Push

Configure the API and worker with the same `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY` and `WEB_PUSH_SUBJECT`. Keeping them blank disables delivery. Generate a VAPID pair with `npm exec -w @dayfold/api -- web-push generate-vapid-keys` and use a contact `mailto:` URI. Production requires HTTPS. Localhost development and automated tests capture payload metadata without contacting browser vendors. Use a compatible browser. On iOS and iPadOS, users add Dayfold to the Home Screen and open it there before subscribing. Browser and operating-system restrictions can delay or prevent delivery. [MDN PushManager.subscribe](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe) · [WebKit Web Push](https://webkit.org/blog/16535/) · [Node web-push](https://github.com/web-push-libs/web-push)

```mermaid
sequenceDiagram
  participant U as User
  participant B as Browser
  participant A as Authenticated API
  participant D as Device repository
  U->>B: Subscribe this browser
  B->>B: Request permission and subscribe with VAPID public key
  B->>A: Submit browser subscription
  A->>D: Register for authenticated owner
  D-->>B: Return hashed device id
```

```mermaid
sequenceDiagram
  participant W as Worker
  participant P as Browser push provider
  participant S as Service worker
  participant A as Authenticated API
  W->>W: Recheck current condition and channel consent
  W->>P: Send encrypted opaque dispatch ID
  P->>S: Deliver opaque dispatch
  S->>A: Revalidate dispatch using current browser cookie
  S->>S: Show generic notification if allowed
  S->>A: Revalidate again after notification click
  S->>S: Open approved same-origin route
```

A browser may register only when the VAPID pair is configured. An account may register up to ten devices. A subscription expires at the browser expiry or one year, whichever is earlier. Expired devices are excluded from delivery. Registration and delivery prune overdue rows for that account. Provider 404 and 410 responses remove the affected endpoint. Transient failures retry through pg-boss. Per-device receipts retain successful attempts across retries. Account deletion cascades device, dispatch and receipt deletion.

Sign-out closes visible Dayfold notices and removes the current browser subscription locally and from the account where reachable. The service worker also checks the current signed-in account before displaying or opening a notice, including after switching accounts. Failure to reach the API suppresses the app notification. Browser vendors may substitute generic system notifications when an app suppresses display. The service worker has no fetch handlers or application caches.
