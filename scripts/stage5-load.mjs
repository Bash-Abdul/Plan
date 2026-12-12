import { randomBytes, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { cpus, totalmem } from 'node:os'
import { setTimeout as delay } from 'node:timers/promises'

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

const port = 31439
const origin = 'http://localhost:' + port
const api = origin + '/api/v1'
const env = {
  ...process.env,
  DATABASE_URL: database.href,
  NODE_ENV: 'test',
  EMAIL_PROVIDER: 'capture',
  LOG_LEVEL: 'info',
  PORT: String(port),
  WORKER_HEALTH_PORT: '31440',
  WEB_ORIGINS: origin,
  WEB_APP_ORIGIN: origin,
  BETTER_AUTH_URL: origin,
  BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
  WEB_PUSH_SUBJECT: '',
  WEB_PUSH_PUBLIC_KEY: '',
  WEB_PUSH_PRIVATE_KEY: '',
}
const children = []
const jobSamples = []
const require = createRequire(new URL('../apps/api/package.json', import.meta.url))
const { Client } = require('pg')
const db = new Client({ connectionString: database.href, application_name: 'dayfold-load-probe' })
function run(entry) {
  const child = spawn(process.execPath, [entry], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(child)
  child.stderr.pipe(process.stderr)
  let pending = ''
  child.stdout.on('data', (chunk) => {
    pending += chunk
    const lines = pending.split('\n')
    pending = lines.pop()
    for (const line of lines) {
      try {
        const { msg, queue, durationMs, readyDelayMs, queues, rssBytes } = JSON.parse(line)
        if (queue && /Job/.test(msg)) jobSamples.push({ queue, durationMs, readyDelayMs, msg })
        if (queues) console.log(JSON.stringify({ queues, rssBytes }))
      } catch {
        // Startup can include human-readable Nest diagnostics.
      }
    }
  })
  return child
}

async function waitFor(url = api + '/health/ready') {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const ready = await fetch(url, { signal: AbortSignal.timeout(1000) }).catch(() => null)
    if (ready?.ok) return
    await delay(250)
  }
  throw new Error('Test process readiness timed out')
}

async function request(path, account, { method = 'GET', body } = {}) {
  const response = await fetch(api + path, {
    method,
    headers: {
      Origin: origin,
      ...(account ? { Cookie: account.cookie, 'X-Dayfold-Account': account.id } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  })
  if (!response.ok) throw new Error(method + ' ' + path.split('?')[0] + ' HTTP ' + response.status)
  const text = await response.text()
  const payload = text ? JSON.parse(text) : undefined
  return { payload, response }
}

async function write(path, account, body, method = 'POST') {
  return (await request(path, account, { method, body })).payload
}

function day(offset) {
  return new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)
}

async function seed(taskCount, expenseCount) {
  const { payload, response } = await request('/auth/sign-up/email', undefined, {
    method: 'POST',
    body: {
      name: 'Synthetic capacity fixture',
      email: randomUUID() + '@example.invalid',
      password: randomBytes(24).toString('hex'),
    },
  })
  const account = {
    id: payload.user.id,
    cookie: response.headers
      .getSetCookie()
      .find((value) => value.includes('.session_token='))
      ?.split(';')[0],
  }
  if (!account.cookie) throw new Error('Missing test session cookie')
  await db.query('UPDATE "User" SET "emailVerified" = true WHERE id = $1', [account.id])
  await write('/users/me/onboarding', account, undefined, 'PUT')
  for (let i = 0; i < taskCount; i += 1) {
    await write('/tasks', account, {
      title: 'Synthetic planner task ' + i,
      scheduledDate: day(i % 3 === 0 ? -42 : i % 10),
      ...(i % 3 === 0 ? { repeat: { frequency: 'weekly' } } : {}),
    })
  }
  for (let i = 0; i < expenseCount; i += 1) {
    await write('/money/entries', account, {
      kind: 'expense',
      title: 'Synthetic expense ' + i,
      date: day(-(i * 3)),
      currency: 'GBP',
      amountMinor: String(100 + i),
      category: 'Groceries',
    })
  }
  const book = await write('/notebooks', account, { title: 'Synthetic notebook' })
  const pagePath = '/notebooks/' + book.id + '/pages'
  const page = await write(pagePath, account, { title: 'Synthetic page' })
  const { payload: settings } = await request('/assistance/preferences', account)
  await write(
    '/assistance/preferences',
    account,
    {
      ...settings,
      enabled: true,
      inApp: true,
      email: true,
      emailBriefings: true,
      morningAt: null,
      eveningAt: null,
      quietStart: null,
      quietEnd: null,
      domains: ['tasks', 'calendar', 'money'],
    },
    'PUT',
  )
  return { ...account, pagePath, page }
}

function stats(samples) {
  const ordered = samples.map(({ ms }) => ms).sort((a, b) => a - b)
  const at = (fraction) => Math.round(ordered[Math.ceil(ordered.length * fraction) - 1])
  return {
    requests: samples.length,
    failures: samples.filter(({ failure }) => failure).length,
    p50Ms: at(0.5),
    p95Ms: at(0.95),
    p99Ms: at(0.99),
  }
}

async function benchmark(accounts, concurrency) {
  const range = '?from=' + day(-14) + '&to=' + day(16)
  const endpoints = [
    '/users/me',
    '/today',
    '/schedule' + range,
    '/notifications/unread',
    '/notifications',
    '/money' + range,
    '/assistance/insights',
    'notebook search',
  ]
  const plan = Array.from({ length: 80 }, (_, index) => ({
    path: endpoints[index % endpoints.length],
    account: accounts[(index + Math.floor(index / endpoints.length)) % accounts.length],
  }))
  const samples = []
  const beginning = performance.now()
  let cursor = 0
  await Promise.all(
    Array.from({ length: concurrency }, async () => {
      while (cursor < plan.length) {
        const { path, account } = plan[cursor++]
        const start = performance.now()
        let failure
        try {
          await request(
            path === 'notebook search' ? account.pagePath + '?q=Synthetic' : path,
            account,
          )
        } catch (error) {
          failure = error.message
        }
        samples.push({ path, ms: performance.now() - start, failure })
      }
    }),
  )
  console.log(
    JSON.stringify({
      concurrency,
      requestsPerSecond: Math.round((samples.length * 1000) / (performance.now() - beginning)),
      ...stats(samples),
      routes: Object.fromEntries(
        endpoints.map((path) => [
          path.split('?')[0],
          stats(samples.filter((sample) => sample.path === path)),
        ]),
      ),
      errors: [...new Set(samples.map(({ failure }) => failure).filter(Boolean))],
    }),
  )
  if (samples.some(({ failure }) => failure)) process.exitCode = 1
}

async function stop(child) {
  if (child.exitCode !== null || child.signalCode !== null) return
  const ended = once(child, 'exit')
  child.kill('SIGTERM')
  await ended
}

async function timedDelivery(accounts, label, restart) {
  const eligibleAt = Math.ceil((Date.now() + 12_000) / 60_000) * 60_000
  const slot = new Date(eligibleAt).toISOString()
  const briefing = restart ? 'evening' : 'morning'
  await Promise.all(
    accounts.map(async (account) => {
      const { payload: preferences } = await request('/assistance/preferences', account)
      await write(
        '/assistance/preferences',
        account,
        {
          ...preferences,
          [briefing + 'At']: slot.slice(11, 16),
        },
        'PUT',
      )
    }),
  )
  const start = new Date(eligibleAt + 30 * 60_000).toISOString().slice(0, 16)
  const finish = new Date(eligibleAt + 45 * 60_000).toISOString().slice(0, 16)
  const events = await Promise.all(
    accounts.map((account) =>
      write('/calendar/events', account, {
        title: label,
        allDay: false,
        localStart: start,
        localEnd: finish,
        timezone: 'UTC',
      }),
    ),
  )
  await delay(Math.max(0, eligibleAt + (restart ? 2_000 : 0) - Date.now()))
  const restartedAt = restart ? await restart() : null
  return Promise.all(
    accounts.map(async (account, index) => {
      for (let attempt = 0; attempt < 55; attempt += 1) {
        const {
          rows: [sample],
        } = await db.query(
          `SELECT n."createdAt", a."finishedAt", a."emailState"
           FROM "Notification" n LEFT JOIN "AssistanceDispatch" a
             ON a.key = $3 AND n."userId" = a."userId" AND a.channel = 'email'
          WHERE n."userId" = $1 AND n."sourceId" = $2`,
          [account.id, events[index].id, briefing + ':' + slot.slice(0, 10)],
        )
        if (sample?.emailState === 'accepted') {
          return {
            eligibilityToInboxMs: sample.createdAt.getTime() - eligibleAt,
            eligibilityToCaptureMs: sample.finishedAt.getTime() - eligibleAt,
            ...(restartedAt ? { restartToInboxMs: sample.createdAt.getTime() - restartedAt } : {}),
          }
        }
        await delay(1000)
      }
      throw new Error('Timed assistance did not reach both inbox and capture transport')
    }),
  )
}

try {
  await db.connect()
  run('apps/api/dist/main.js')
  await waitFor()
  const small = await seed(8, 2)
  const large = await seed(60, 10)
  const worker = run('apps/api/dist/worker/main.js')
  const workerReady = 'http://127.0.0.1:31440/health/ready'
  await waitFor(workerReady)
  console.log(
    JSON.stringify({
      cpu: cpus()[0]?.model,
      logicalCpus: cpus().length,
      memoryBytes: totalmem(),
      fixtures: [
        { tasks: 8, expenses: 2 },
        { tasks: 60, expenses: 10 },
      ],
    }),
  )
  for (const concurrency of [1, 4, 12]) await benchmark([small, large], concurrency)
  const mutations = await Promise.all(
    [small, large].map(async (account) => {
      const taskStart = performance.now()
      await write('/tasks', account, { title: 'Concurrent planner task', scheduledDate: day(0) })
      const taskMs = Math.round(performance.now() - taskStart)
      const noteStart = performance.now()
      await write(
        account.pagePath + '/' + account.page.id,
        account,
        {
          title: 'Updated synthetic page',
          revision: account.page.revision,
          document: { type: 'doc', content: [{ type: 'paragraph' }] },
        },
        'PUT',
      )
      return { taskMs, notebookSaveMs: Math.round(performance.now() - noteStart) }
    }),
  )
  console.log(JSON.stringify({ mutations }))
  const { rows: connections } = await db.query(
    'SELECT state, count(*)::int AS count FROM pg_stat_activity WHERE datname = current_database() AND pid <> pg_backend_pid() GROUP BY state ORDER BY state',
  )
  console.log(JSON.stringify({ connections }))
  const normalDelivery = await timedDelivery([small, large], 'Synthetic scheduled event')
  await stop(worker)
  const restartedDelivery = await timedDelivery(
    [small, large],
    'Synthetic recovery event',
    async () => {
      const restartedAt = Date.now()
      run('apps/api/dist/worker/main.js')
      await waitFor(workerReady)
      return restartedAt
    },
  )
  console.log(JSON.stringify({ normalDelivery, restartedDelivery, jobSamples }))
} finally {
  await Promise.all([...children.map(stop), db.end()])
}
