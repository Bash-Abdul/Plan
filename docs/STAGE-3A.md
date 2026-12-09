# Stage 3A frontend foundation

Stage 3A connects the existing web app to Stage 2 accounts, onboarding, preferences and workspace settings. PostgreSQL owns persistent application data. Planner domain APIs and tables are deferred.

## Routing and deployment

The route configuration uses React Router Data Mode with browser history, nested guest, account, onboarding, workspace and settings layouts, plus a dedicated catch-all page. Account gates wait for the session and preferences. Deep links are retained through sign-in and onboarding. The workspace tabs use stable routes and custom labels. Disabled module URLs explain how to enable the module.

Domain screens, onboarding and settings pages are loaded with route-level dynamic imports. The app shell, session gates and feedback views are available eagerly. Navigation state announces a pending route, and route error boundaries offer reload and home recovery. TanStack Query handles first fetches and background state separately. Forms retain their drafts on failure, disable submission while pending and show status or errors.

Vite builds assets for the site root. Use a host fallback that serves `index.html` for application routes. Route `/api/v1/*` to Nest and serve `/assets/*` as files before falling back. For example, a reverse proxy can apply `try_files $uri $uri/ /index.html` for the application location and `try_files $uri =404` for its assets location. The build includes a `_redirects` fallback for static hosts that honour that convention. Configure the API proxy separately when using a same-origin deployment.

Use `VITE_API_ORIGIN` when the API lives at a separate origin. Keep browser cookie deployments same-site, use HTTPS and add the exact web origin to `WEB_ORIGINS`. The browser client uses only credentialed HTTP requests and Better Auth cookies. The server remains independently deployable.

## State and compatibility

TanStack Query keys separate the session from account-specific preferences and module configuration. The account ID scopes the key and is also sent as an expected-account precondition. The API uses the authenticated cookie to select the owner and returns 412 if a stale client expected another account. An expired session or a 412 refreshes identity and drops stale account state. Logout cancels and clears account queries. Updates use server responses and targeted invalidation. Requests accept cancellation signals. Query data is kept in memory with a 30-second default stale time and five-minute garbage-collection time. Session checks use a shorter stale time and refetch on focus and reconnect.

The old planner Context supplies empty, read-only previews and retains the original feature layouts. The generic Entry type and rendering helpers remain available for domain migration. The web app has no active reads or writes to `dayfold-planner-v2`, sessionStorage, IndexedDB or a persisted Query cache. There is no client-side token storage. Existing local data stays where it was. Account details are not inferred from prototype data.

Workspace labels and ordering are editable. Profile shows the name and email from the account and provides sign-out. Timezone, locale, currency, theme and first day of the week save through the API. Theme applies across the authenticated interface. The other preferences will drive formatting and scheduling when the respective domain APIs are integrated. Onboarding saves the selected module settings before marking onboarding complete. A retry after a partial failure safely repeats the module replacement.

Unconnected planner domains are read-only previews. Create, edit, delete, planner search, reminders and progress recording require their domain APIs. Today’s empty layout hides disabled module summaries. Reminder delivery and historical progress policy remain future implementation decisions.

## Reproducing browser verification

Use a fresh local PostgreSQL test database, apply the migrations, and start the API against that database. Configure Better Auth and CORS for the local web preview origin. The tests create disposable accounts, so avoid pointing the browser build at a shared API or database.

```sh
npm exec -- playwright install chromium
VITE_API_ORIGIN=http://localhost:3000 npm run build
npm run preview -- --port 4178 --strictPort
# In another terminal, while the API and preview are running
npm run test:browser
```

The test runner defaults to `http://localhost:4178`. Set `PLAYWRIGHT_BASE_URL` to another local preview origin if needed. Chromium also needs its system shared libraries.

## Verification results

- Clean workspace install, lint, API formatting check, both strict type checks and both production builds passed. The new frontend files also passed the shared Prettier rules. Vite reports dependency-level `use client` notices during the build and produces the client bundle successfully.
- Two Chromium scenarios passed against Vite preview, the standalone API and an isolated, freshly migrated PostgreSQL 18 database. They cover deep links, history, nested refreshes, guest and onboarding redirects, disabled routes, true 404s, API 404 handling, network and background-refresh recovery, validation errors, duplicate submission prevention, render errors and failed route chunks.
- Browser tests verified saved preferences, module order and labels, onboarding and theme across reloads and separate sessions. Account switching cleared visible state, expiry returned the browser to sign-in, and the session cookie was HTTP-only. The legacy LocalStorage value survived byte-for-byte. No extra LocalStorage keys, sessionStorage or IndexedDB databases were created.
- Chromium checked keyboard focus, no horizontal overflow at 1280, 768 and 390 pixels, and primary text contrast against the card colour. This was automated browser verification. A manual screen-reader and multi-browser review was outside this run.
- All 16 API tests passed, including rejection of a stale account precondition. The new test database used the existing migration. Stage 3A introduced no schema changes.
- The entry JavaScript measured 382.93 kB, or 121.45 kB gzip. Stage 1 measured 275.58 kB, or 84.24 kB gzip. The increase is the cost of the new routing and account infrastructure. Planner route chunks range from 1.71 to 6.21 kB before compression, with shared planner UI and schedule chunks loaded on demand. The mascot asset hash matches Stage 1.

Verification uses the two supplied Stage 3A attachments. The separately referenced original brief was not present. Production hosting was documented and local SPA fallback was exercised through Vite preview. Stage 3B domain implementation remains pending review.
