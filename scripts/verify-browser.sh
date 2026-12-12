#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

node --input-type=module <<'JS'
const database = new URL(process.env.TEST_DATABASE_URL ?? '')
if (
  !['postgres:', 'postgresql:'].includes(database.protocol) ||
  !['localhost', '127.0.0.1', '[::1]'].includes(database.hostname) ||
  !/^\/[a-z0-9_]+_test$/.test(database.pathname) ||
  database.search ||
  (process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).pathname === database.pathname)
) {
  throw new Error('Use a separate loopback TEST_DATABASE_URL ending in _test')
}
JS

export DATABASE_URL="$TEST_DATABASE_URL"
export NODE_ENV=test PORT=31438 EMAIL_PROVIDER=capture
export BETTER_AUTH_URL=http://localhost:31438
export BETTER_AUTH_SECRET="$(openssl rand -hex 32)"
export WEB_ORIGINS=http://localhost:4178 WEB_APP_ORIGIN=http://localhost:4178
export VITE_API_ORIGIN="$BETTER_AUTH_URL" PLAYWRIGHT_BASE_URL="$WEB_APP_ORIGIN"
export WEB_PUSH_SUBJECT=mailto:browser@example.invalid
push_keys="$(cd apps/api && node --input-type=module -e 'import { generateVAPIDKeys } from "web-push"; const keys = generateVAPIDKeys(); console.log(keys.publicKey, keys.privateKey)')"
read -r WEB_PUSH_PUBLIC_KEY WEB_PUSH_PRIVATE_KEY <<< "$push_keys"
export WEB_PUSH_PUBLIC_KEY WEB_PUSH_PRIVATE_KEY
export DAYFOLD_BROWSER_PUSH_CAPTURE=1
unset WORKER_HEALTH_PORT

npm run db:deploy
NODE_ENV=production npm run build -w @dayfold/web
logs="$(mktemp -d)"
pids=()
cleanup() {
  for pid in "${pids[@]}"; do
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT
node apps/api/dist/main.js > "$logs/api.log" 2>&1 &
pids+=("$!")
node node_modules/vite/bin/vite.js preview apps/web --host 127.0.0.1 --port 4178 --strictPort > "$logs/web.log" 2>&1 &
pids+=("$!")
for url in "$BETTER_AUTH_URL/api/v1/health/ready" "$PLAYWRIGHT_BASE_URL/login"; do
  for attempt in {1..40}; do
    if curl -fsS -o /dev/null "$url" 2>/dev/null; then break; fi
    sleep 0.25
  done
  if ! curl -fsS -o /dev/null "$url"; then
    echo "Browser services failed to start. Logs are under $logs" >&2
    exit 1
  fi
done
node apps/api/dist/worker/main.js > "$logs/worker.log" 2>&1 &
pids+=("$!")
echo "Synthetic browser test service logs are under $logs"
npm run test:browser -- "$@"
