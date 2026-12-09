import { jest } from '@jest/globals'
import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import request from 'supertest'
import { createApp } from '../dist/app.js'
import { Database } from '../dist/database/database.service.js'
import { UsersService } from '../dist/users/users.service.js'

const origin = 'http://localhost:5173'
const authPath = '/api/v1/auth'
const me = '/api/v1/users/me'
let app
let http
let a
let b
const users = []

beforeAll(async () => {
  const target = new URL(process.env.TEST_DATABASE_URL ?? 'file:///missing')
  if (
    process.env.NODE_ENV !== 'test' ||
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
    !/^\/[a-z0-9_]+_test$/.test(target.pathname) ||
    target.search
  ) {
    throw new Error(
      'Set TEST_DATABASE_URL to a dedicated local PostgreSQL database ending in _test',
    )
  }
  if (process.env.DATABASE_URL) {
    const configured = new URL(process.env.DATABASE_URL)
    if (configured.pathname === target.pathname)
      throw new Error('Test database must differ from DATABASE_URL')
  }
  Object.assign(process.env, {
    DATABASE_URL: target.href,
    BETTER_AUTH_URL: 'http://localhost:3000',
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    WEB_ORIGINS: origin,
    LOG_LEVEL: 'silent',
    API_BODY_LIMIT_BYTES: '1024',
  })
  app = await createApp()
  await app.init()
  http = request(app.getHttpServer())
})

afterAll(async () => {
  if (!app) return
  try {
    await app.get(Database).client.user.deleteMany({ where: { id: { in: users } } })
  } finally {
    await app.close()
  }
})

async function register() {
  const email = `dayfold-${randomUUID()}@example.com`
  const password = randomBytes(20).toString('hex')
  const response = await http
    .post(authPath + '/sign-up/email')
    .set('Origin', origin)
    .send({ name: 'Dayfold Test', email, password })
    .expect(200)
  users.push(response.body.user.id)
  expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/i)
  return {
    email,
    password,
    id: response.body.user.id,
    cookie: response.headers['set-cookie'][0].split(';')[0],
    token: response.headers['set-auth-token'],
  }
}

test('starts, reports health and rejects unauthenticated requests', async () => {
  const live = await http.get('/api/v1/health/live').expect(200, { status: 'ok' })
  expect(live.headers['x-request-id']).toBeTruthy()
  expect(live.headers['x-content-type-options']).toBe('nosniff')
  await http.get('/api/v1/health/ready').expect(200, { status: 'ok' })
  const denied = await http.get(me).expect(401)
  expect(denied.body.requestId).toBe(denied.headers['x-request-id'])
  await http
    .patch(me + '/preferences')
    .send({ theme: 'dark' })
    .expect(401)
})

test('registers, signs in, reads session and invalidates cookies and bearer on logout', async () => {
  const user = await register()
  await http
    .post(authPath + '/sign-in/email')
    .set('Origin', origin)
    .send({ email: user.email, password: 'incorrect-password' })
    .expect(401)
  const signedIn = await http
    .post(authPath + '/sign-in/email')
    .send({ email: user.email, password: user.password })
    .expect(200)
  const cookie = signedIn.headers['set-cookie'][0].split(';')[0]
  const token = signedIn.headers['set-auth-token']
  expect(token).toBeTruthy()
  const session = await http
    .get(authPath + '/get-session')
    .set('Cookie', cookie)
    .expect(200)
  expect(session.body.user.id).toBe(user.id)
  await http
    .get(me)
    .set('Cookie', cookie)
    .expect(200, {
      user: { id: user.id, name: 'Dayfold Test', email: user.email, emailVerified: false },
    })
  await http
    .patch(me + '/preferences')
    .set('Authorization', 'Bearer ' + token)
    .send({ theme: 'dark' })
    .expect(200)
  await http
    .post(authPath + '/sign-out')
    .set('Origin', origin)
    .set('Cookie', cookie)
    .expect(200)
  await http.get(me).set('Cookie', cookie).expect(401)
  await http
    .get(me)
    .set('Authorization', 'Bearer ' + token)
    .expect(401)
})

describe('workspace configuration', () => {
  beforeAll(async () => {
    a = await register()
    b = await register()
  })

  const cookie = () => ({ Cookie: a.cookie, Origin: origin })

  test('validates preferences, enforces origin and ownership, and completes onboarding once', async () => {
    const defaults = {
      timezone: 'UTC',
      locale: 'en-GB',
      currency: 'GBP',
      theme: 'system',
      firstDayOfWeek: 1,
      onboardingCompletedAt: null,
    }
    const initialReads = await Promise.all([
      http
        .get(me + '/preferences')
        .set(cookie())
        .expect(200, defaults),
      http
        .get(me + '/preferences')
        .set(cookie())
        .expect(200, defaults),
    ])
    expect(initialReads).toHaveLength(2)
    for (const invalid of [
      { timezone: 'Europe/Nowhere' },
      { timezone: '+01:00' },
      { locale: 'en_GB' },
      { currency: 'ZZZ' },
      { theme: null },
      { firstDayOfWeek: '1' },
      { firstDayOfWeek: 7 },
      { userId: b.id },
    ]) {
      await http
        .patch(me + '/preferences')
        .set(cookie())
        .send(invalid)
        .expect(400)
    }
    await http
      .patch(me + '/preferences')
      .set('Cookie', a.cookie)
      .send({ theme: 'dark' })
      .expect(403)
    await http
      .patch(me + '/preferences')
      .set({ ...cookie(), Origin: 'https://untrusted.example' })
      .send({ theme: 'dark' })
      .expect(403)
    await http
      .patch(me + '/preferences')
      .set(cookie())
      .set('Content-Type', 'application/json')
      .send('{broken')
      .expect(400)
    const updates = {
      timezone: 'Europe/London',
      locale: 'fr-FR',
      currency: 'EUR',
      theme: 'dark',
      firstDayOfWeek: 0,
    }
    await http
      .patch(me + '/preferences')
      .set(cookie())
      .send(updates)
      .expect(200, { ...defaults, ...updates })
    const first = await http
      .put(me + '/onboarding')
      .set(cookie())
      .expect(200)
    expect(first.body.onboardingCompletedAt).toEqual(expect.any(String))
    await http
      .put(me + '/onboarding')
      .set(cookie())
      .expect(200, first.body)
    await http
      .get(me + '/preferences')
      .set('Cookie', b.cookie)
      .expect(200, defaults)
  })

  test('persists disabled state, order, labels and re-enabling for the owner only', async () => {
    const { body: original } = await http
      .get(me + '/modules')
      .set(cookie())
      .expect(200)
    expect(original.modules.map(({ moduleId }) => moduleId)).toEqual([
      'tasks',
      'calendar',
      'groceries',
      'self-care',
      'fitness',
      'notebook',
      'money',
      'rules',
    ])
    const modules = original.modules.toReversed()
    modules[0] = { ...modules[0], enabled: false, displayLabel: '  Commitments  ' }
    const { body: saved } = await http
      .put(me + '/modules')
      .set(cookie())
      .send({ modules })
      .expect(200)
    expect(saved.modules[0]).toEqual({
      moduleId: 'rules',
      displayLabel: 'Commitments',
      enabled: false,
    })
    await http
      .get(me + '/modules')
      .set(cookie())
      .expect(200, saved)
    await http
      .get(me + '/modules')
      .set('Cookie', b.cookie)
      .expect(200, original)
    modules[0] = { ...modules[0], enabled: true, displayLabel: null }
    await http
      .put(me + '/modules')
      .set(cookie())
      .send({ modules })
      .expect(200)
    await http
      .get(me + '/modules')
      .set(cookie())
      .expect(200, { modules })
    for (const invalid of [
      { modules: [{ ...modules[0], moduleId: 'today' }, ...modules.slice(1)] },
      { modules: [modules[1], ...modules.slice(1)] },
      { modules: [null, ...modules.slice(1)] },
      { modules: modules.slice(1) },
      { modules, userId: b.id },
    ]) {
      await http
        .put(me + '/modules')
        .set(cookie())
        .send(invalid)
        .expect(400)
    }
    await http
      .get(me + '/modules')
      .set(cookie())
      .expect(200, { modules })
  })
})

test('serves defaults without writes, then persists defaults on onboarding', async () => {
  const db = app.get(Database).client
  const headers = { Cookie: b.cookie, Origin: origin }
  expect(await db.userPreference.count({ where: { userId: b.id } })).toBe(0)
  expect(await db.workspaceModule.count({ where: { userId: b.id } })).toBe(0)

  const prefs = await http
    .get(me + '/preferences')
    .set(headers)
    .expect(200)
  expect(prefs.body).toMatchObject({
    timezone: 'UTC',
    theme: 'system',
    onboardingCompletedAt: null,
  })
  const modules = await http
    .get(me + '/modules')
    .set(headers)
    .expect(200)
  expect(modules.body.modules).toHaveLength(8)
  expect(modules.body.modules.every((module) => module.enabled)).toBe(true)
  expect(await db.userPreference.count({ where: { userId: b.id } })).toBe(0)
  expect(await db.workspaceModule.count({ where: { userId: b.id } })).toBe(0)

  const [first, second] = await Promise.all([
    http
      .put(me + '/onboarding')
      .set(headers)
      .expect(200),
    http
      .put(me + '/onboarding')
      .set(headers)
      .expect(200),
  ])
  expect(first.body).toEqual(second.body)
  expect(first.body.onboardingCompletedAt).toEqual(expect.any(String))
  expect(await db.userPreference.count({ where: { userId: b.id } })).toBe(1)
  expect(await db.workspaceModule.count({ where: { userId: b.id } })).toBe(8)
})

test('rejects mixed credentials and untrusted origins without mutating either account', async () => {
  const bearer = { Authorization: 'Bearer ' + b.token }
  const mixed = { ...bearer, Cookie: a.cookie, Origin: origin }
  const before = await http
    .get(me + '/preferences')
    .set(bearer)
    .expect(200)
  await http.get(me).set(mixed).expect(400)
  await http
    .get(authPath + '/get-session')
    .set(mixed)
    .expect(400)
  await http
    .post(authPath + '/sign-out')
    .set(mixed)
    .expect(400)
  await http
    .patch(me + '/preferences')
    .set(mixed)
    .send({ currency: 'JPY' })
    .expect(400)

  for (const value of ['null', 'https://untrusted.example']) {
    await http
      .patch(me + '/preferences')
      .set({ ...bearer, Origin: value })
      .send({ currency: 'JPY' })
      .expect(403)
    await http
      .post(authPath + '/sign-out')
      .set({ ...bearer, Origin: value })
      .expect(403)
  }

  await http
    .get(me + '/preferences')
    .set(bearer)
    .expect(200, before.body)
  await http.get(me).set('Cookie', a.cookie).expect(200)
  await http.get(me).set('Authorization', 'Bearer unsigned-session').expect(401)
  const preflight = await http
    .options(me + '/preferences')
    .set({
      Origin: origin,
      'Access-Control-Request-Method': 'PATCH',
      'Access-Control-Request-Headers': 'content-type',
    })
    .expect(204)
  expect(preflight.headers['access-control-allow-origin']).toBe(origin)
  expect(preflight.headers['access-control-allow-credentials']).toBe('true')
  const untrusted = await http
    .options(me + '/preferences')
    .set({
      Origin: 'https://untrusted.example',
      'Access-Control-Request-Method': 'PATCH',
    })
    .expect(204)
  expect(untrusted.headers['access-control-allow-origin']).toBeUndefined()
})

test('serialises competing replacements and rejects invalid labels before writing', async () => {
  const headers = { Cookie: a.cookie, Origin: origin }
  const { body: before } = await http
    .get(me + '/modules')
    .set(headers)
    .expect(200)
  const left = { modules: before.modules.map((module) => ({ ...module, displayLabel: 'Plan A' })) }
  const right = {
    modules: before.modules.toReversed().map((module) => ({
      ...module,
      enabled: !module.enabled,
      displayLabel: 'Plan B',
    })),
  }
  const [first, second, parallelRead] = await Promise.all([
    http
      .put(me + '/modules')
      .set(headers)
      .send(left)
      .expect(200, left),
    http
      .put(me + '/modules')
      .set(headers)
      .send(right)
      .expect(200, right),
    http
      .get(me + '/modules')
      .set(headers)
      .expect(200),
  ])
  expect([first.body, second.body, before]).toContainEqual(parallelRead.body)
  const { body: after } = await http
    .get(me + '/modules')
    .set(headers)
    .expect(200)
  expect([left, right]).toContainEqual(after)

  const invalid = {
    modules: after.modules.map((module, index) =>
      index === 7
        ? { ...module, displayLabel: 'Hidden\u202e label' }
        : { ...module, enabled: false },
    ),
  }
  await http
    .put(me + '/modules')
    .set(headers)
    .send(invalid)
    .expect(400)
  await http
    .get(me + '/modules')
    .set(headers)
    .expect(200, after)
})

test('bounds both HTTP parsers and returns a safe correlated error for malformed JSON', async () => {
  const response = await http
    .patch(me + '/preferences')
    .set({ Cookie: a.cookie, Origin: origin })
    .set('Content-Type', 'application/json')
    .send('{"private":"do not echo"')
    .expect(400)
  expect(response.body).toEqual({
    statusCode: 400,
    message: 'Malformed JSON',
    requestId: response.headers['x-request-id'],
  })
  for (const target of [me + '/preferences', authPath + '/sign-in/email']) {
    const oversized = target.startsWith(authPath) ? http.post(target) : http.patch(target)
    const result = await oversized
      .set('Origin', origin)
      .send({ payload: 'a'.repeat(1024) })
      .expect(413)
    expect(result.body).toEqual({
      statusCode: 413,
      message: 'Request body too large',
      requestId: result.headers['x-request-id'],
    })
  }

  const malformedAuth = await http
    .post(authPath + '/sign-in/email')
    .set('Content-Type', 'application/json')
    .send('{"email":')
    .expect(400)
  expect(malformedAuth.body).toEqual({
    statusCode: 400,
    message: 'Malformed JSON',
    requestId: malformedAuth.headers['x-request-id'],
  })
})

test('sanitises unexpected server errors while retaining correlation', async () => {
  const spy = jest
    .spyOn(app.get(UsersService), 'getPreferences')
    .mockRejectedValueOnce(new TypeError('private connection details'))
  try {
    const result = await http
      .get(me + '/preferences')
      .set('Cookie', a.cookie)
      .expect(500)
    expect(result.body).toEqual({
      statusCode: 500,
      message: 'Internal server error',
      requestId: result.headers['x-request-id'],
    })
  } finally {
    spy.mockRestore()
  }
})

test('uses the socket peer for authentication rate limits even when headers are forged', async () => {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const spoofed = '192.0.2.' + (attempt + 1)
    const response = await http
      .post(authPath + '/change-password')
      .set({
        'X-Forwarded-For': spoofed,
        'X-Dayfold-Client-Address': spoofed,
      })
      .send({ currentPassword: 'current-test-password', newPassword: 'different-test-password' })
    expect(response.status).toBe(attempt < 3 ? 401 : 429)
  }
})

test('tasks persist owned categories, scheduling, deadlines, checklist and completion', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/tasks'
  const category = (
    await http
      .post(base + '/categories')
      .set(owner)
      .send({ name: ' Home ' })
      .expect(201)
  ).body
  await http
    .post(base + '/categories')
    .set(owner)
    .send({ name: 'home' })
    .expect(409)
  await http.post(base).set(other).send({ title: 'Other', categoryId: category.id }).expect(404)
  await http.post(base).set(owner).send({ title: 'Bad date', deadline: '2026-02-31' }).expect(400)
  const body = {
    title: 'Plan a trip',
    scheduledDate: '2026-12-01',
    deadline: '2026-11-30',
    scheduledTime: '09:30',
    categoryId: category.id,
    priority: 'high',
  }
  const created = (await http.post(base).set(owner).send(body).expect(201)).body
  const path = base + '/' + created.id
  await http.get(path).set(other).expect(404)
  await http.get(base).set(other).expect(200, { items: [], nextOffset: null })
  const checklist = (
    await http
      .post(path + '/subtasks')
      .set(owner)
      .send({ title: 'Buy tickets' })
      .expect(201)
  ).body
  await http
    .put(path + '/subtasks/' + checklist.id + '/completion')
    .set(other)
    .send({ completed: true })
    .expect(404)
  await http
    .put(path + '/subtasks/' + checklist.id + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200)
  const carry = await http
    .patch(path + '/schedule')
    .set(owner)
    .send({ date: '2026-12-09' })
    .expect(200)
  expect(carry.body).toMatchObject({
    id: created.id,
    scheduledDate: '2026-12-09',
    deadline: body.deadline,
  })
  expect(carry.body.subtasks[0].completedAt).toEqual(expect.any(String))
  const list = await http
    .get(base)
    .set(owner)
    .query({ from: '2026-12-09', to: '2026-12-10', categoryId: category.id })
    .expect(200)
  expect(list.body.items.map((task) => task.id)).toEqual([created.id])
  const done = await http
    .put(path + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200)
  await http
    .put(path + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200, done.body)
  await http
    .patch(path + '/schedule')
    .set(owner)
    .send({ date: '2026-12-10' })
    .expect(409)
  const reopened = await http
    .put(path + '/completion')
    .set(owner)
    .send({ completed: false })
    .expect(200)
  expect(reopened.body.completedAt).toBeNull()
  await http
    .put(path)
    .set(owner)
    .send({ ...body, title: 'Trip planned' })
    .expect(200)
  await http
    .delete(base + '/categories/' + category.id)
    .set(owner)
    .expect(204)
  expect((await http.get(path).set(owner).expect(200)).body.category).toBeNull()
  await http.delete(path).set(owner).expect(204)
  await http.get(path).set(owner).expect(404)
})

test('calendar keeps all-day dates and timed instants distinct and projects owned tasks', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/calendar'
  const { body: original } = await http
    .get(me + '/modules')
    .set(owner)
    .expect(200)
  const enableTasks = (enabled) => ({
    modules: original.modules.map((module) =>
      module.moduleId === 'tasks' ? { ...module, enabled } : module,
    ),
  })
  await http
    .put(me + '/modules')
    .set(owner)
    .send(enableTasks(true))
    .expect(200)
  const range = { from: '2026-03-29', to: '2026-03-30' }
  const allDay = (
    await http
      .post(base + '/events')
      .set(owner)
      .send({
        title: 'Weekend away',
        allDay: true,
        startsOn: '2026-03-28',
        endsOn: '2026-03-30',
      })
      .expect(201)
  ).body
  const timed = {
    title: 'Breakfast',
    allDay: false,
    localStart: '2026-03-29T09:00',
    localEnd: '2026-03-29T10:00',
    timezone: 'Europe/London',
  }
  const event = (
    await http
      .post(base + '/events')
      .set(owner)
      .send(timed)
      .expect(201)
  ).body
  expect(event.startsAt).toBe('2026-03-29T08:00:00.000Z')
  await http
    .post(base + '/events')
    .set(owner)
    .send({ ...timed, localStart: '2026-03-29T01:30' })
    .expect(400)
  await http
    .post(base + '/events')
    .set(owner)
    .send({ ...timed, localStart: '2026-10-25T01:30', localEnd: '2026-10-25T03:00' })
    .expect(400)
  const task = (
    await http
      .post('/api/v1/tasks')
      .set(owner)
      .send({
        title: 'Bring keys',
        scheduledDate: '2026-03-29',
      })
      .expect(201)
  ).body
  const response = await http.get(base).set(owner).query(range).expect(200)
  expect(response.body.events).toHaveLength(2)
  expect(response.body.tasks.map((row) => row.id)).toEqual([task.id])
  await http
    .put(me + '/modules')
    .set(owner)
    .send(enableTasks(false))
    .expect(200)
  expect((await http.get(base).set(owner).query(range).expect(200)).body.tasks).toEqual([])
  await http
    .get('/api/v1/tasks/' + task.id)
    .set(owner)
    .expect(200)
  await http
    .put(me + '/modules')
    .set(owner)
    .send(original)
    .expect(200)
  await http
    .patch(me + '/preferences')
    .set(owner)
    .send({ timezone: 'America/Los_Angeles' })
    .expect(200)
  const afterZone = await http
    .get(base + '/events/' + allDay.id)
    .set(owner)
    .expect(200)
  expect(afterZone.body).toMatchObject({
    startsOn: '2026-03-28',
    endsOn: '2026-03-30',
    displayStart: '2026-03-28',
  })
  await http
    .get(base + '/events/' + event.id)
    .set(other)
    .expect(404)
  await http
    .get(base)
    .set(other)
    .query(range)
    .expect(200, { events: [], tasks: [], truncated: false })
  await http
    .put(base + '/events/' + event.id)
    .set(owner)
    .send({ ...timed, title: 'Brunch' })
    .expect(200)
  await http
    .delete(base + '/events/' + event.id)
    .set(owner)
    .expect(204)
  await http
    .delete(base + '/events/' + allDay.id)
    .set(owner)
    .expect(204)
  await http
    .delete('/api/v1/tasks/' + task.id)
    .set(owner)
    .expect(204)
  await http
    .patch(me + '/preferences')
    .set(owner)
    .send({ timezone: 'Europe/London' })
    .expect(200)
})

test('bounds recurring tasks and preserves historical occurrence state when a series changes', async () => {
  const headers = { Cookie: a.cookie, Origin: origin }
  const path = '/api/v1/tasks'
  const { body: task } = await http
    .post(path)
    .set(headers)
    .send({
      title: 'Month-end review',
      priority: 'none',
      scheduledDate: '2025-01-31',
      repeat: { frequency: 'monthly' },
    })
    .expect(201)
  const target = path + '/' + task.id
  const range = '?from=2025-01-31&to=2025-04-01'
  const dates = (body) =>
    body.items.filter((row) => row.id === task.id).map((row) => row.occurrenceDate)
  assert.deepEqual(
    dates(
      (
        await http
          .get(path + range)
          .set(headers)
          .expect(200)
      ).body,
    ),
    ['2025-01-31', '2025-03-31'],
  )
  await http
    .put(target + '/occurrences/2025-02-28')
    .set(headers)
    .send({ state: 'completed' })
    .expect(404)
  await http
    .put(target + '/occurrences/2025-01-31')
    .set(headers)
    .send({ state: 'completed' })
    .expect(204)
  await http
    .put(target + '/occurrences/2025-03-31')
    .set(headers)
    .send({ state: 'skipped' })
    .expect(204)
  await http
    .put(target + '/occurrences/2025-03-31')
    .set(headers)
    .send({ state: 'open' })
    .expect(204)
  await http
    .put(target + '/occurrences/2025-01-31')
    .set({ Cookie: b.cookie, Origin: origin })
    .send({ state: 'open' })
    .expect(404)
  await http
    .put(target)
    .set(headers)
    .send({
      title: 'Month-end review',
      priority: 'none',
      scheduledDate: '2025-01-31',
      repeat: { frequency: 'daily' },
    })
    .expect(200)
  await http.delete(target).set(headers).expect(204)
  const { body } = await http
    .get(path + range)
    .set(headers)
    .expect(200)
  assert.deepEqual(dates(body), ['2025-01-31', '2025-03-31'])
  assert.deepEqual(
    body.items.filter((row) => row.id === task.id).map((row) => row.occurrenceState),
    ['completed', 'open'],
  )
})

test('routine edits preserve stable step completion and invalid replacements roll back', async () => {
  const headers = { Cookie: a.cookie, Origin: origin }
  const path = '/api/v1/rules'
  const startDate = '2025-01-01'
  const date = '2025-01-02'
  const payload = {
    kind: 'routine',
    title: 'Early start',
    startDate,
    repeat: { frequency: 'daily' },
  }
  const { body: rule } = await http
    .post(path)
    .set(headers)
    .send({
      ...payload,
      steps: [{ label: 'Stretch' }, { label: 'Make tea' }],
    })
    .expect(201)
  const [stretch, tea] = rule.steps
  const target = path + '/' + rule.id
  const completion = target + '/occurrences/' + date + '/steps/' + stretch.id
  await http.put(completion).set(headers).send({ completed: true }).expect(204)
  await http
    .put(completion)
    .set({ Cookie: b.cookie, Origin: origin })
    .send({ completed: false })
    .expect(404)
  await http
    .put(target)
    .set(headers)
    .send({
      ...payload,
      title: 'This update must roll back',
      steps: [
        { id: stretch.id, label: 'Changed label' },
        { id: stretch.id, label: 'Duplicate' },
      ],
    })
    .expect(400)
  const { body: unchanged } = await http.get(target).set(headers).expect(200)
  assert.equal(unchanged.title, payload.title)
  assert.deepEqual(
    unchanged.steps.map((step) => step.label),
    ['Stretch', 'Make tea'],
  )
  await http
    .put(target)
    .set(headers)
    .send({
      ...payload,
      steps: [
        { id: tea.id, label: 'Make tea' },
        { id: stretch.id, label: 'Stretch' },
      ],
    })
    .expect(200)
  const range = '?section=self-care&from=2025-01-02&to=2025-01-03'
  const { body } = await http
    .get(path + range)
    .set(headers)
    .expect(200)
  const occurrence = body.occurrences.find((entry) => entry.id === rule.id)
  assert.deepEqual(
    occurrence.steps.map(({ id, completed }) => [id, completed]),
    [
      [tea.id, false],
      [stretch.id, true],
    ],
  )
  await http
    .put(target)
    .set(headers)
    .send({
      ...payload,
      steps: [{ id: tea.id, label: 'Make tea' }],
    })
    .expect(200)
  const historical = (
    await http
      .get(path + range)
      .set(headers)
      .expect(200)
  ).body.occurrences.find((entry) => entry.id === rule.id)
  assert.equal(historical.steps.find((step) => step.id === stretch.id).completed, true)
})

test('Today combines enabled account records and preserves them when modules are hidden', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const date = '2024-08-12'
  const path = '/api/v1/today?date=' + date
  await http.get(path).expect(401)
  await http.get('/api/v1/today?date=2024-02-30').set(owner).expect(400)
  const { body: prior } = await http
    .get(me + '/modules')
    .set(owner)
    .expect(200)
  const enabled = ['tasks', 'calendar', 'self-care', 'rules']
  await http
    .put(me + '/modules')
    .set(owner)
    .send({
      modules: prior.modules.map((module) => ({
        ...module,
        enabled: enabled.includes(module.moduleId),
      })),
    })
    .expect(200)
  const { body: task } = await http
    .post('/api/v1/tasks')
    .set(owner)
    .send({ title: 'Send the plan', scheduledDate: date, deadline: '2024-08-13' })
    .expect(201)
  await http
    .put('/api/v1/tasks/' + task.id + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200)
  const { body: event } = await http
    .post('/api/v1/calendar/events')
    .set(owner)
    .send({ title: 'Catch up', allDay: true, startsOn: date, endsOn: '2024-08-13' })
    .expect(201)
  const { body: upcoming } = await http
    .post('/api/v1/calendar/events')
    .set(owner)
    .send({ title: 'Pick up flowers', allDay: true, startsOn: '2024-08-19', endsOn: '2024-08-20' })
    .expect(201)
  const { body: habit } = await http
    .post('/api/v1/rules')
    .set(owner)
    .send({
      kind: 'habit',
      title: 'Journal',
      startDate: date,
      repeat: { frequency: 'weekly', weekdays: [1, 3], until: '2024-08-14' },
    })
    .expect(201)
  const habitsRange = '?section=rules&from=2024-08-12&to=2024-08-19'
  const { body: habits } = await http
    .get('/api/v1/rules' + habitsRange)
    .set(owner)
    .expect(200)
  expect(
    habits.occurrences.filter((entry) => entry.id === habit.id).map((entry) => entry.date),
  ).toEqual([date, '2024-08-14'])
  const { body: result } = await http.get(path).set(owner).expect(200)
  expect(result.tasks.map((row) => row.id)).toEqual([task.id])
  expect(result.events.map((row) => row.id)).toEqual([event.id])
  expect(result.upcoming.map((row) => row.id)).toEqual([upcoming.id])
  expect(result.habits.map((row) => row.id)).toEqual([habit.id])
  expect(result.progress.tasks).toEqual({ completed: 1, total: 1 })
  expect((await http.get(path).set(other).expect(200)).body.tasks).toEqual([])
  await http
    .put(me + '/modules')
    .set(owner)
    .send({
      modules: prior.modules.map((module) => ({ ...module, enabled: false })),
    })
    .expect(200)
  const { body: hidden } = await http.get(path).set(owner).expect(200)
  expect(hidden).toMatchObject({
    enabled: [],
    tasks: [],
    events: [],
    upcoming: [],
    habits: [],
    routines: [],
    progress: {},
  })
  await http
    .get('/api/v1/tasks/' + task.id)
    .set(owner)
    .expect(200)
  await http
    .get('/api/v1/calendar/events/' + event.id)
    .set(owner)
    .expect(200)
  await http
    .get('/api/v1/rules/' + habit.id)
    .set(owner)
    .expect(200)
  await http
    .put(me + '/modules')
    .set(owner)
    .send(prior)
    .expect(200)
})

test('recurring timed events keep local start times through a daylight-saving gap', async () => {
  const headers = { Cookie: a.cookie, Origin: origin }
  const target = '/api/v1/calendar/events'
  const { body: event } = await http
    .post(target)
    .set(headers)
    .send({
      title: 'Early walk',
      allDay: false,
      timezone: 'Europe/London',
      localStart: '2026-03-28T01:30',
      localEnd: '2026-03-28T02:30',
      repeat: { frequency: 'daily', until: '2026-03-30' },
    })
    .expect(201)
  const { body } = await http
    .get('/api/v1/calendar?from=2026-03-28&to=2026-03-31')
    .set(headers)
    .expect(200)
  expect(body.events.filter((row) => row.id === event.id).map((row) => row.startsAt)).toEqual([
    '2026-03-28T01:30:00.000Z',
    '2026-03-29T01:30:00.000Z',
    '2026-03-30T00:30:00.000Z',
  ])
  await http
    .put(target + '/' + event.id + '/occurrences/2026-03-29')
    .set(headers)
    .send({ state: 'completed' })
    .expect(204)
})

test('allows a native bearer-only logout and invalidates that session', async () => {
  await http
    .post(authPath + '/sign-out')
    .set('Authorization', 'Bearer ' + b.token)
    .expect(200)
  await http
    .get(me)
    .set('Authorization', 'Bearer ' + b.token)
    .expect(401)
  await http.get(me).set('Cookie', a.cookie).expect(200)
})

test('a client expecting another account cannot read or write workspace settings', async () => {
  const headers = { Cookie: a.cookie, Origin: origin }
  const { body: before } = await http
    .get(me + '/preferences')
    .set(headers)
    .expect(200)
  await http
    .get(me + '/preferences')
    .set({ ...headers, 'X-Dayfold-Account': b.id })
    .expect(412)
  await http
    .patch(me + '/preferences')
    .set({ ...headers, 'X-Dayfold-Account': b.id })
    .send({ currency: 'JPY' })
    .expect(412)
  await http
    .get(me + '/preferences')
    .set({ ...headers, 'X-Dayfold-Account': a.id })
    .expect(200, before)
})
