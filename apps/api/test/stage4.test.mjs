import { createECDH, randomBytes, randomUUID } from 'node:crypto'
import request from 'supertest'
import { jest } from '@jest/globals'
import { createApp } from '../dist/app.js'
import { RemindersService } from '../dist/reminders/reminders.service.js'
import { Database } from '../dist/database/database.service.js'
import { PushTransport } from '../dist/push/push-transport.js'
import { EmailTransport } from '../dist/email/email-transport.js'
import { EmailDeliveriesRepository } from '../dist/email/email-deliveries.repository.js'
import { AssistanceService } from '../dist/assistance/assistance.service.js'

const origin = 'http://localhost:5173'
let app
let http
let a
let b
let assistanceAccount

beforeAll(async () => {
  const target = new URL(process.env.TEST_DATABASE_URL ?? 'file:///missing')
  if (
    process.env.NODE_ENV !== 'test' ||
    !['postgres:', 'postgresql:'].includes(target.protocol) ||
    !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) ||
    !/^\/[a-z0-9_]+_test$/.test(target.pathname) ||
    target.search ||
    (process.env.DATABASE_URL && new URL(process.env.DATABASE_URL).pathname === target.pathname)
  )
    throw new Error('Use a dedicated local PostgreSQL test database')
  const vapid = createECDH('prime256v1')
  vapid.generateKeys()
  Object.assign(process.env, {
    DATABASE_URL: target.href,
    BETTER_AUTH_URL: 'http://localhost:3000',
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    WEB_ORIGINS: origin,
    WEB_APP_ORIGIN: origin,
    EMAIL_PROVIDER: 'capture',
    WEB_PUSH_SUBJECT: 'mailto:test@example.invalid',
    WEB_PUSH_PUBLIC_KEY: vapid.getPublicKey().toString('base64url'),
    WEB_PUSH_PRIVATE_KEY: Buffer.from(
      vapid.getPrivateKey().toString('hex').padStart(64, '0'),
      'hex',
    ).toString('base64url'),
    LOG_LEVEL: 'silent',
  })
  app = await createApp()
  await app.init()
  http = request(app.getHttpServer())
  a = await register()
  b = await register()
  assistanceAccount = await register()
})

afterAll(async () => {
  if (!app) return
  try {
    await app.get(Database).client.user.deleteMany({
      where: { id: { in: [a?.id, b?.id, assistanceAccount?.id].filter(Boolean) } },
    })
  } finally {
    await app.close()
  }
})

async function register() {
  const result = await http
    .post('/api/v1/auth/sign-up/email')
    .set('Origin', origin)
    .send({
      name: 'Stage 4 tests',
      email: randomUUID() + '@example.invalid',
      password: randomBytes(20).toString('hex'),
    })
    .expect(200)
  return { id: result.body.user.id, cookie: result.headers['set-cookie'][0].split(';')[0] }
}

test('shopping lists own items, copy as unchecked, and copy prior meals idempotently', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const root = '/api/v1/groceries'
  const { body: list } = await http
    .post(root + '/lists')
    .set(owner)
    .send({ title: 'Friday shop' })
    .expect(201)
  const path = root + '/lists/' + list.id
  await http.get(path).set(other).expect(404)
  await http
    .post(path + '/items')
    .set(other)
    .send({ title: 'Rice' })
    .expect(404)
  const { body: rice } = await http
    .post(path + '/items')
    .set(owner)
    .send({ title: 'Rice', category: 'Cupboard', quantity: '1.250', unit: 'kg' })
    .expect(201)
  const { body: apples } = await http
    .post(path + '/items')
    .set(owner)
    .send({ title: 'Apples' })
    .expect(201)
  await http
    .put(path + '/items/order')
    .set(owner)
    .send({ itemIds: [apples.id, rice.id] })
    .expect(204)
  await http
    .put(path + '/items/order')
    .set(owner)
    .send({ itemIds: [rice.id, randomUUID()] })
    .expect(409)
  await http
    .patch(path + '/items/' + rice.id + '/purchase')
    .set(owner)
    .send({ purchased: true })
    .expect(200)
  const { body: original } = await http.get(path).set(owner).expect(200)
  expect(original.items.map(({ title, purchased }) => [title, purchased])).toEqual([
    ['Apples', false],
    ['Rice', true],
  ])
  const { body: copy } = await http
    .post(path + '/copy')
    .set(owner)
    .send({ title: 'Next shop' })
    .expect(201)
  const copied = (
    await http
      .get(root + '/lists/' + copy.id)
      .set(owner)
      .expect(200)
  ).body.items
  expect(copied.map(({ title, purchased }) => [title, purchased])).toEqual([
    ['Apples', false],
    ['Rice', false],
  ])
  expect(copied[1].id).not.toBe(rice.id)
  await http.delete(path).set(owner).expect(204)
  await http.get(path).set(owner).expect(404)
  await http
    .post(root + '/meals')
    .set(owner)
    .send({ title: 'Pasta', slot: 'Dinner', date: '2026-12-09' })
    .expect(201)
  const copyWeek = () =>
    http
      .post(root + '/meals/copy-week')
      .set(owner)
      .send({ from: '2026-12-14' })
  expect((await copyWeek().expect(200)).body.copied).toBe(1)
  expect((await copyWeek().expect(200)).body.copied).toBe(0)
  const { body: meals } = await http
    .get(root + '/meals?from=2026-12-14')
    .set(owner)
    .expect(200)
  expect(meals.planned).toMatchObject([{ title: 'Pasta', date: '2026-12-16' }])
  expect(
    (
      await http
        .get(root + '/meals?from=2026-12-14')
        .set(other)
        .expect(200)
    ).body.planned,
  ).toEqual([])
})

test('Self-care uses dated Rules occurrences and preserves account-scoped daily check-ins', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const { body: activity } = await http
    .post('/api/v1/rules')
    .set(owner)
    .send({
      kind: 'activity',
      title: 'Take a short break',
      category: 'Wellbeing',
      startDate: '2027-03-18',
      repeat: { frequency: 'daily' },
    })
    .expect(201)
  const rules = '/api/v1/rules?section=self-care&from=2027-03-18&to=2027-03-20'
  await http
    .put('/api/v1/rules/' + activity.id + '/occurrences/2027-03-18')
    .set(owner)
    .send({ state: 'completed' })
    .expect(204)
  const own = (await http.get(rules).set(owner).expect(200)).body.occurrences
  expect(own.map(({ date, state }) => [date, state])).toEqual([
    ['2027-03-18', 'completed'],
    ['2027-03-19', 'open'],
  ])
  expect((await http.get(rules).set(other).expect(200)).body.occurrences).toEqual([])
  const base = '/api/v1/self-care/check-ins'
  await http
    .put(base + '/2027-03-18')
    .set(owner)
    .send({ mood: 6 })
    .expect(400)
  await http
    .put(base + '/2027-03-18')
    .set(owner)
    .send({ mood: 3, energy: 4, water: 0 })
    .expect(204)
  const range = '?from=2027-03-18&to=2027-03-20'
  expect(
    (
      await http
        .get(base + range)
        .set(owner)
        .expect(200)
    ).body,
  ).toEqual([{ date: '2027-03-18', mood: 3, energy: 4, water: 0 }])
  expect(
    (
      await http
        .get(base + range)
        .set(other)
        .expect(200)
    ).body,
  ).toEqual([])
  await http
    .put(base + '/2027-03-18')
    .set(owner)
    .send({})
    .expect(204)
  expect(
    (
      await http
        .get(base + range)
        .set(owner)
        .expect(200)
    ).body,
  ).toEqual([])
})

test('fitness logs and goal history survive changes; completion cancels workout reminders', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/fitness'
  const recent = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  const { body: plan } = await http
    .post(base + '/plans')
    .set(owner)
    .send({
      title: 'Outdoor walk',
      date: recent,
      time: '10:00',
      duration: 25,
      category: 'Movement',
    })
    .expect(201)
  const url = base + '/plans/' + plan.id
  await http.get(url).set(other).expect(404)
  const { body: reminder } = await http
    .post('/api/v1/reminders')
    .set(owner)
    .send({
      source: 'workout',
      sourceId: plan.id,
      offsetMinutes: 0,
      inApp: true,
      email: false,
    })
    .expect(201)
  const db = app.get(Database).client
  const delivery = await db.reminderDelivery.findFirstOrThrow({
    where: { reminderId: reminder.id },
  })
  const complete = () =>
    http
      .post(url + '/complete')
      .set(owner)
      .send({ date: '2026-04-09' })
      .expect(200)
  const [first, second] = await Promise.all([complete(), complete()])
  expect(first.body.id).toBe(second.body.id)
  await app.get(RemindersService).deliver(delivery.id, delivery.dueAt)
  expect((await db.reminderDelivery.findUnique({ where: { id: delivery.id } })).state).toBe(
    'cancelled',
  )
  await http.put(url).set(owner).send({ title: 'Changed', date: recent, duration: 50 }).expect(204)
  await http.delete(url).set(owner).expect(204)
  await http
    .put(base + '/goal/2026-04-06')
    .set(owner)
    .send({ count: 2 })
    .expect(204)
  await http
    .put(base + '/goal/2026-04-13')
    .set(owner)
    .send({ count: 5 })
    .expect(204)
  await http
    .post(base + '/measurements')
    .set(owner)
    .send({ date: '2026-04-09', name: 'Weight', amount: '72.5', unit: 'kg' })
    .expect(204)
  await db.workoutLog.createMany({
    data: Array.from({ length: 101 }, () => ({
      userId: a.id,
      title: 'Aggregate fixture',
      date: '2026-04-10',
      duration: 2,
    })),
  })
  const { body: firstWeek } = await http
    .get(base + '?from=2026-04-06&to=2026-04-13')
    .set(owner)
    .expect(200)
  expect(firstWeek).toMatchObject({
    goal: 2,
    stats: { logged: 102, activeDays: 2, minutes: 227 },
    truncated: true,
  })
  expect(firstWeek.logs[0]).toMatchObject({ title: 'Outdoor walk', duration: 25, planId: null })
  expect(firstWeek.measurements[0]).toMatchObject({ amount: '72.5', unit: 'kg' })
  expect(
    (
      await http
        .get(base + '?from=2026-04-13&to=2026-04-20')
        .set(owner)
        .expect(200)
    ).body.goal,
  ).toBe(5)
  expect(
    (
      await http
        .get(base + '?from=2026-04-06&to=2026-04-13')
        .set(other)
        .expect(200)
    ).body.stats.logged,
  ).toBe(0)
})

test('notebook pages reject unsupported documents and stale revisions', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/notebooks'
  const { body: book } = await http
    .post(base)
    .set(owner)
    .send({ title: 'Private notes' })
    .expect(201)
  const pages = base + '/' + book.id + '/pages'
  await http.get(pages).set(other).expect(404)
  const { body: page } = await http
    .post(pages)
    .set(owner)
    .send({ title: 'Research notes' })
    .expect(201)
  const path = pages + '/' + page.id
  const document = {
    type: 'doc',
    content: [
      {
        type: 'heading',
        attrs: { level: 2 },
        content: [{ type: 'text', text: 'A useful thought', marks: [{ type: 'underline' }] }],
      },
    ],
  }
  await http
    .put(path)
    .set(other)
    .send({ title: 'Foreign edit', revision: page.revision, document })
    .expect(404)
  await http
    .put(path)
    .set(owner)
    .send({
      title: 'Unsupported',
      revision: page.revision,
      document: { type: 'doc', content: [{ type: 'unsupported', attrs: { source: 'external' } }] },
    })
    .expect(400)
  await http
    .put(path)
    .set(owner)
    .send({
      title: 'Invalid text',
      revision: page.revision,
      document: {
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: 'invalid\0text' }] }],
      },
    })
    .expect(400)
  const update = (title) =>
    http.put(path).set(owner).send({ title, revision: page.revision, document })
  const responses = await Promise.all([update('Version A'), update('Version B')])
  expect(responses.map((result) => result.status).sort()).toEqual([200, 409])
  const final = (await http.get(path).set(owner).expect(200)).body
  expect(final).toMatchObject({ document, revision: page.revision + 1 })
  const search = (
    await http
      .get(pages + '?q=useful')
      .set(owner)
      .expect(200)
  ).body
  expect(search).toEqual([{ id: page.id, title: final.title }])
  await http
    .delete(base + '/' + book.id)
    .set(owner)
    .expect(204)
  await http.get(path).set(owner).expect(404)
})

test('money totals use exact minor units and paid bills keep their original currency and amount', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/money'
  const range = base + '?from=2032-02-01&to=2032-03-01&month=2032-02'
  const entries = base + '/entries'
  const bill = {
    title: 'Subscription',
    date: '2032-02-02',
    currency: 'GBP',
    kind: 'bill',
    amountMinor: '2999',
    repeat: { frequency: 'monthly' },
  }
  await http
    .post(entries)
    .set(owner)
    .send({ ...bill, amountMinor: '0.20' })
    .expect(400)
  await http.post(entries).set(owner).send(bill).expect(204)
  const initial = (await http.get(range).set(owner).expect(200)).body
  const id = initial.entries[0].id
  await http
    .get(entries + '/' + id)
    .set(other)
    .expect(404)
  const payment = entries + '/' + id + '/payment'
  await http.put(payment).set(other).send({ date: bill.date }).expect(404)
  await http.put(payment).set(owner).send({ date: '2032-02-03' }).expect(404)
  await http.put(payment).set(owner).send({ date: bill.date }).expect(204)
  await http.put(payment).set(owner).send({ date: bill.date }).expect(204)
  await http
    .put(entries + '/' + id)
    .set(owner)
    .send({ ...bill, currency: 'EUR', amountMinor: '4500' })
    .expect(204)
  await http.patch('/api/v1/users/me/preferences').set(owner).send({ currency: 'EUR' }).expect(200)
  await http
    .post(entries)
    .set(owner)
    .send({
      kind: 'income',
      title: 'Income',
      date: '2032-02-01',
      currency: 'EUR',
      amountMinor: '900719925474099',
    })
    .expect(204)
  await app.get(Database).client.moneyEntry.createMany({
    data: Array.from({ length: 101 }, () => ({
      userId: a.id,
      kind: 'expense',
      title: 'Small expense',
      date: '2032-02-12',
      currency: 'GBP',
      amountMinor: 10n,
    })),
  })
  await http
    .put(base + '/budget')
    .set(owner)
    .send({ month: '2032-02', currency: 'GBP', amountMinor: '10000' })
    .expect(204)
  await http
    .delete(entries + '/' + id)
    .set(owner)
    .expect(204)
  const result = (await http.get(range).set(owner).expect(200)).body
  expect(result.truncated).toBe(true)
  expect(result.entries).toHaveLength(100)
  expect(result.entries.find((row) => row.id === id)).toMatchObject({
    paid: true,
    currency: 'GBP',
    amountMinor: '2999',
  })
  expect(result.totals).toEqual([
    { currency: 'EUR', incomeMinor: '900719925474099', spentMinor: '0', budgetMinor: null },
    { currency: 'GBP', incomeMinor: '0', spentMinor: '4009', budgetMinor: '10000' },
  ])
  expect((await http.get(range).set(other).expect(200)).body.totals).toEqual([])
  await http.patch('/api/v1/users/me/preferences').set(owner).send({ currency: 'GBP' }).expect(200)
})

test('Today hides disabled domains and counts workout plans beyond the display limit', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const date = '2030-04-12'
  const dashboard = '/api/v1/today?date=' + date
  const modules = '/api/v1/users/me/modules'
  const created = (
    await http
      .post('/api/v1/fitness/plans')
      .set(owner)
      .send({ date, title: 'Walk outside', duration: 20 })
      .expect(201)
  ).body
  await http
    .post('/api/v1/fitness/plans/' + created.id + '/complete')
    .set(owner)
    .send({ date })
    .expect(200)
  await http
    .post('/api/v1/groceries/meals')
    .set(owner)
    .send({ date, title: 'Rice and vegetables', slot: 'Dinner' })
    .expect(201)
  await http
    .put('/api/v1/self-care/check-ins/' + date)
    .set(owner)
    .send({ water: 0, energy: 4 })
    .expect(204)
  await app.get(Database).client.workoutPlan.createMany({
    data: Array.from({ length: 100 }, () => ({
      userId: a.id,
      title: 'Additional workout',
      date,
      duration: 2,
    })),
  })
  const visible = (await http.get(dashboard).set(owner).expect(200)).body
  expect(visible).toMatchObject({
    checkIn: { date, water: 0, energy: 4, mood: null },
    meals: [{ date, title: 'Rice and vegetables' }],
    progress: { fitness: { completed: 1, total: 101 } },
    progressComplete: true,
    truncated: true,
  })
  expect(visible.workouts).toHaveLength(100)
  expect((await http.get(dashboard).set(other).expect(200)).body).toMatchObject({
    workouts: [],
    meals: [],
    checkIn: null,
    progress: { fitness: { completed: 0, total: 0 } },
  })
  const original = (await http.get(modules).set(owner).expect(200)).body.modules
  const hidden = new Set(['fitness', 'groceries', 'self-care'])
  await http
    .put(modules)
    .set(owner)
    .send({
      modules: original.map((module) =>
        hidden.has(module.moduleId) ? { ...module, enabled: false } : module,
      ),
    })
    .expect(200)
  const filtered = (await http.get(dashboard).set(owner).expect(200)).body
  expect(filtered).toMatchObject({ workouts: [], meals: [], checkIn: null })
  expect(filtered.progress).not.toHaveProperty('fitness')
  expect(filtered.enabled.filter((id) => hidden.has(id))).toEqual([])
  await http
    .get('/api/v1/fitness/plans/' + created.id)
    .set(owner)
    .expect(200)
  await http.put(modules).set(owner).send({ modules: original }).expect(200)
  expect((await http.get(dashboard).set(owner).expect(200)).body.progress.fitness).toEqual({
    completed: 1,
    total: 101,
  })
})

test('weekly and monthly income stays expected until received and preserves confirmed history', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/money'
  const weekly = {
    kind: 'income',
    title: 'Weekly work',
    date: '2035-01-05',
    currency: 'GBP',
    amountMinor: '6050',
    repeat: { frequency: 'weekly' },
  }
  const monthly = {
    ...weekly,
    title: 'Monthly work',
    date: '2035-01-10',
    repeat: { frequency: 'monthly' },
  }
  await http
    .post(base + '/entries')
    .set(owner)
    .send(weekly)
    .expect(204)
  await http
    .post(base + '/entries')
    .set(owner)
    .send(monthly)
    .expect(204)
  const range = base + '?from=2035-01-01&to=2035-03-01'
  const initial = (await http.get(range).set(owner).expect(200)).body
  expect(initial.entries.filter((entry) => entry.title === weekly.title)).toHaveLength(8)
  expect(
    initial.entries.filter((entry) => entry.title === monthly.title).map(({ date }) => date),
  ).toEqual(['2035-01-10', '2035-02-10'])
  expect(initial.totals).toEqual([])
  const id = initial.entries.find((entry) => entry.title === monthly.title).id
  const path = base + '/entries/' + id
  await http
    .put(path + '/payment')
    .set(other)
    .send({ date: monthly.date })
    .expect(404)
  await http
    .put(path + '/payment')
    .set(owner)
    .send({ date: '2035-01-11' })
    .expect(404)
  await http
    .put(path + '/payment')
    .set(owner)
    .send({ date: monthly.date })
    .expect(204)
  await http
    .put(path + '/payment')
    .set(owner)
    .send({ date: monthly.date })
    .expect(204)
  await http
    .put(path)
    .set(owner)
    .send({ ...monthly, amountMinor: '7300' })
    .expect(204)
  const updated = (await http.get(range).set(owner).expect(200)).body
  expect(updated.entries.filter((entry) => entry.id === id)).toMatchObject([
    { date: '2035-01-10', recurring: true, paid: true, amountMinor: '6050' },
    { date: '2035-02-10', recurring: true, paid: false, amountMinor: '7300' },
  ])
  expect(updated.spending).toEqual([])
  expect(updated.totals).toEqual([
    { currency: 'GBP', incomeMinor: '6050', spentMinor: '0', budgetMinor: null },
  ])
})

test('typing a task category reuses the account’s matching category', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const path = '/api/v1/tasks'
  const add = (title, categoryName) =>
    http.post(path).set(owner).send({ title, categoryName }).expect(201)
  const [first, second] = await Promise.all([
    add('Buy a lamp', 'Home'),
    add('Call the plumber', 'home'),
  ])
  expect(first.body.category.id).toBe(second.body.category.id)
  const categories = (
    await http
      .get(path + '/categories')
      .set(owner)
      .expect(200)
  ).body
  expect(categories.filter(({ name }) => name.toLowerCase() === 'home')).toHaveLength(1)
  await http
    .post(path)
    .set(other)
    .send({ title: 'Other task', categoryId: first.body.category.id })
    .expect(404)
})

test('moving all carried-over tasks preserves deadlines and leaves other records alone', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/tasks'
  const today = new Date().toISOString().slice(0, 10)
  const create = async (auth, title, scheduledDate) =>
    (
      await http
        .post(base)
        .set(auth)
        .send({ title, scheduledDate, deadline: '2024-05-05' })
        .expect(201)
    ).body
  const old = await create(owner, 'Carried appointment', '2024-05-01')
  const future = await create(owner, 'Already rescheduled', '2099-05-01')
  const foreign = await create(other, 'Another account', '2024-05-01')
  const before = (
    await http
      .get(base + '/carry-over')
      .set(owner)
      .expect(200)
  ).body
  expect(before.map(({ id }) => id)).toContain(old.id)
  expect(before.map(({ id }) => id)).not.toContain(future.id)
  expect(before.map(({ id }) => id)).not.toContain(foreign.id)
  await http
    .patch(base + '/carry-over/today')
    .set(owner)
    .expect(204)
  const moved = (
    await http
      .get(base + '/' + old.id)
      .set(owner)
      .expect(200)
  ).body
  expect(moved).toMatchObject({ scheduledDate: today, deadline: '2024-05-05' })
  expect(
    (
      await http
        .get(base + '/' + future.id)
        .set(owner)
        .expect(200)
    ).body.scheduledDate,
  ).toBe('2099-05-01')
  expect(
    (
      await http
        .get(base + '/' + foreign.id)
        .set(other)
        .expect(200)
    ).body.scheduledDate,
  ).toBe('2024-05-01')
  await http
    .patch(base + '/carry-over/today')
    .set(owner)
    .expect(204)
  expect(
    (
      await http
        .get(base + '/carry-over')
        .set(owner)
        .expect(200)
    ).body,
  ).toEqual([])
})

test('care products validate stock and remain account-owned', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const base = '/api/v1/self-care/products'
  const data = { name: 'Daily sunscreen', stock: 2 }
  await http.post(base).send(data).expect(401)
  await http
    .post(base)
    .set(owner)
    .send({ ...data, stock: -1 })
    .expect(400)
  await http.post(base).set(owner).send(data).expect(204)
  const [product] = (await http.get(base).set(owner).expect(200)).body
  expect(product).toMatchObject(data)
  expect((await http.get(base).set(other).expect(200)).body).toEqual([])
  const path = base + '/' + product.id
  await http
    .put(path)
    .set(other)
    .send({ ...data, stock: 0 })
    .expect(404)
  await http.delete(path).set(other).expect(404)
  await http
    .put(path)
    .set(owner)
    .send({ ...data, stock: 0 })
    .expect(204)
  expect((await http.get(base).set(owner).expect(200)).body[0].stock).toBe(0)
  await http.delete(path).set(owner).expect(204)
  expect((await http.get(base).set(owner).expect(200)).body).toEqual([])
})

test('parallel Today tracker changes preserve the other metrics', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const date = '2029-06-11'
  const path = '/api/v1/self-care/check-ins/' + date
  await Promise.all([
    http.patch(path).set(owner).send({ mood: 4 }).expect(204),
    http.patch(path).set(owner).send({ water: 5 }).expect(204),
    http.patch(path).set(owner).send({ energy: 3 }).expect(204),
  ])
  const today = '/api/v1/today?date=' + date
  expect((await http.get(today).set(owner).expect(200)).body.checkIn).toMatchObject({
    date,
    mood: 4,
    water: 5,
    energy: 3,
  })
  expect((await http.get(today).set(other).expect(200)).body.checkIn).toBeNull()
  await http.patch(path).set(owner).send({ mood: null }).expect(204)
  await http.patch(path).set(owner).send({}).expect(400)
  expect((await http.get(today).set(owner).expect(200)).body.checkIn).toMatchObject({
    date,
    mood: null,
    water: 5,
    energy: 3,
  })
})

test('routine instructions are returned with the dated steps and survive completion', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const date = '2034-04-04'
  const occurrenceNote = 'Do this before opening the window'
  const body = {
    kind: 'routine',
    title: 'Afternoon reset',
    startDate: date,
    repeat: { frequency: 'once' },
    steps: [{ label: 'Water the plant', note: occurrenceNote }],
  }
  const created = (await http.post('/api/v1/rules').set(owner).send(body).expect(201)).body
  const today = '/api/v1/today?date=' + date
  const before = (await http.get(today).set(owner).expect(200)).body.routines
  const occurrence = before.find(({ id }) => id === created.id)
  expect(occurrence.steps[0]).toMatchObject({ note: occurrenceNote, completed: false })
  await http
    .put(
      '/api/v1/rules/' + created.id + '/occurrences/' + date + '/steps/' + occurrence.steps[0].id,
    )
    .set(owner)
    .send({ completed: true })
    .expect(204)
  const after = (await http.get(today).set(owner).expect(200)).body.routines.find(
    ({ id }) => id === created.id,
  )
  expect(after.steps[0]).toMatchObject({ note: occurrenceNote, completed: true })
  expect(after.state).toBe('completed')
})

test('income source is stored separately from spending categories', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const base = '/api/v1/money'
  const data = {
    kind: 'income',
    title: 'Weekend pay',
    source: 'Local shop',
    date: '2031-05-10',
    currency: 'GBP',
    amountMinor: '1000',
  }
  await http
    .post(base + '/entries')
    .set(owner)
    .send(data)
    .expect(204)
  await http
    .post(base + '/entries')
    .set(owner)
    .send({ ...data, kind: 'expense' })
    .expect(400)
  const result = (
    await http
      .get(base + '?from=2031-05-01&to=2031-06-01')
      .set(owner)
      .expect(200)
  ).body
  expect(result.entries).toMatchObject([{ ...data, category: null }])
  expect(result.spending).toEqual([])
})

test('unified schedule keeps dated milestones, owners and canonical completion', async () => {
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const api = '/api/v1'
  const from = '2043-06-14'
  const to = '2043-06-18'
  const post = async (path, data, code = 201) =>
    (
      await http
        .post(api + path)
        .set(owner)
        .send(data)
        .expect(code)
    ).body
  const url = api + '/schedule?from=' + from + '&to=' + to
  const read = async () => (await http.get(url).set(owner).expect(200)).body.items
  const task = await post('/tasks', {
    title: 'Send forms',
    scheduledDate: from,
    deadline: '2043-06-16',
  })
  const unscheduled = await post('/tasks', { title: 'Whenever' })
  const repeating = await post('/tasks', {
    title: 'Outside-range start',
    scheduledDate: '2043-06-12',
    deadline: '2043-06-14',
    repeat: { frequency: 'daily', until: '2043-06-12' },
  })
  const workout = await post('/fitness/plans', {
    title: 'Strength',
    date: from,
    time: '09:30',
    duration: 30,
  })
  const routine = await post('/rules', {
    title: 'Morning reset',
    kind: 'routine',
    startDate: from,
    repeat: { frequency: 'daily', until: from },
    steps: [{ label: 'Stretch', note: 'Gently' }],
  })
  const commitment = await post('/rules', {
    title: 'Call home',
    kind: 'commitment',
    startDate: from,
  })
  const list = await post('/groceries/lists', { title: 'Weekly shop', scheduledDate: from })
  const book = await post('/notebooks', { title: 'Plans' })
  const page = await post('/notebooks/' + book.id + '/pages', { title: 'Review budget' })
  const review = api + '/notebooks/' + book.id + '/pages/' + page.id + '/review'
  await http.patch(review).set(other).send({ date: from }).expect(404)
  await http.patch(review).set(owner).send({ date: from }).expect(204)
  await post(
    '/money/entries',
    {
      title: 'Membership',
      kind: 'bill',
      date: from,
      amountMinor: '1200',
      currency: 'GBP',
      automaticPayment: true,
      repeat: { frequency: 'weekly' },
    },
    204,
  )

  const result = await read()
  expect(
    result
      .filter(({ sourceId }) => sourceId === task.id)
      .map(({ kind, date, time }) => [kind, date, time]),
  ).toEqual([
    ['task', from, null],
    ['deadline', '2043-06-16', null],
  ])
  expect(result.find(({ sourceId }) => sourceId === repeating.id)).toMatchObject({
    kind: 'deadline',
    date: from,
    occurrenceDate: '2043-06-12',
    state: 'open',
  })
  expect(result.some(({ sourceId }) => sourceId === unscheduled.id)).toBe(false)
  expect(result.find(({ sourceId }) => sourceId === workout.id)).toMatchObject({
    kind: 'workout',
    time: '09:30',
  })
  expect(result.find(({ sourceId }) => sourceId === routine.id)).toMatchObject({
    kind: 'routine',
    progress: { completed: 0, total: 1 },
  })
  expect(result.find(({ sourceId }) => sourceId === commitment.id)).toMatchObject({
    domain: 'rules',
    time: null,
  })
  expect(result.find(({ sourceId }) => sourceId === list.id)).toMatchObject({
    kind: 'shopping',
    time: null,
  })
  expect(result.find(({ sourceId }) => sourceId === page.id)).toMatchObject({
    kind: 'review',
    time: null,
  })
  expect(result.find(({ kind }) => kind === 'bill')).toMatchObject({
    state: 'expected',
    payment: { amountMinor: '1200', currency: 'GBP', automatic: true },
  })
  expect((await http.get(url).set(other).expect(200)).body.items).toEqual([])

  await http
    .put(api + '/tasks/' + task.id + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200)
  await http.patch(review).set(owner).send({ completed: true }).expect(204)
  await http
    .delete(api + '/fitness/plans/' + workout.id)
    .set(owner)
    .expect(204)
  const changed = await read()
  expect(
    changed
      .filter(({ sourceId }) => sourceId === task.id)
      .every(({ state }) => state === 'completed'),
  ).toBe(true)
  expect(changed.find(({ sourceId }) => sourceId === page.id).state).toBe('completed')
  expect(changed.some(({ sourceId }) => sourceId === workout.id)).toBe(false)
})

test('an account can dismiss the assistance introduction without opting into delivery', async () => {
  const path = '/api/v1/assistance'
  const owner = { Cookie: assistanceAccount.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const intro = path + '/introduction'
  expect((await http.get(intro).set(owner).expect(200)).body.show).toBe(true)
  await http
    .post(intro + '/dismiss')
    .set(owner)
    .expect(204)
  await http
    .post(intro + '/dismiss')
    .set(owner)
    .expect(204)
  expect((await http.get(intro).set(owner).expect(200)).body.show).toBe(false)
  expect((await http.get(intro).set(other).expect(200)).body.show).toBe(true)
  expect(
    (
      await http
        .get(path + '/preferences')
        .set(owner)
        .expect(200)
    ).body,
  ).toMatchObject({ enabled: false, email: false, push: false })
})

test('assistance preferences preserve account isolation and require explicit external consent', async () => {
  const path = '/api/v1/assistance/preferences'
  const owner = { Cookie: a.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  await http.get(path).expect(401)
  const { body: defaults } = await http.get(path).set(owner).expect(200)
  expect(defaults).toMatchObject({ enabled: false, level: 'balanced', email: false, push: false })
  await http
    .put(path)
    .set(owner)
    .send({ ...defaults, quietStart: '23:00' })
    .expect(400)
  await http
    .put(path)
    .set(owner)
    .send({ ...defaults, domains: ['calendar', 'calendar'] })
    .expect(400)
  const prefs = {
    ...defaults,
    enabled: true,
    level: 'essential',
    quietStart: '22:00',
    quietEnd: '07:00',
    domains: ['tasks'],
  }
  expect((await http.put(path).set(owner).send(prefs).expect(200)).body).toEqual(prefs)
  expect((await http.get(path).set(other).expect(200)).body.enabled).toBe(false)
  await http.put('/api/v1/users/me/onboarding').set(other).expect(200)
  expect((await http.get(path).set(other).expect(200)).body).toMatchObject({
    enabled: true,
    level: 'balanced',
    morningAt: '08:00',
    eveningAt: '20:00',
    weeklyDay: 0,
    weeklyAt: '18:00',
    inApp: true,
    email: false,
    push: false,
  })
  expect((await http.get(path).set(owner).expect(200)).body).toEqual(prefs)
})

test('automatic deadline notices honour quiet hours, completion and concurrent deduplication', async () => {
  const account = assistanceAccount
  const owner = { Cookie: account.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const api = '/api/v1'
  const path = api + '/assistance/preferences'
  const { body: settings } = await http.get(path).set(owner).expect(200)
  await http
    .put(path)
    .set(owner)
    .send({
      ...settings,
      inApp: true,
      enabled: true,
      level: 'essential',
      domains: ['tasks'],
      quietStart: '08:00',
      quietEnd: '09:00',
    })
    .expect(200)
  const due = '2090-05-10'
  const { body: task } = await http
    .post(api + '/tasks')
    .set(owner)
    .send({ title: 'Submit the form', deadline: due })
    .expect(201)
  const { body: finished } = await http
    .post(api + '/tasks')
    .set(owner)
    .send({ title: 'Already submitted', deadline: due })
    .expect(201)
  await http
    .put(api + '/tasks/' + finished.id + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200)
  await http.get(api + '/assistance/insights').expect(401)
  const insights = async (headers) =>
    (
      await http
        .get(api + '/assistance/insights')
        .set(headers)
        .expect(200)
    ).body.items
  const otherBefore = await insights(other)
  const { body: oldTask } = await http
    .post(api + '/tasks')
    .set(owner)
    .send({ title: 'An unresolved task', deadline: '2020-01-01' })
    .expect(201)
  expect((await insights(owner)).map(({ kind }) => kind)).toContain('overdue-tasks')
  expect(await insights(other)).toEqual(otherBefore)
  await http
    .put(api + '/tasks/' + oldTask.id + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200)
  expect((await insights(owner)).map(({ kind }) => kind)).not.toContain('overdue-tasks')
  const work = await app.get(Database).client.$queryRaw`
    SELECT count(*)::int AS count FROM pgboss.job
    WHERE name = 'assistance-evaluate' AND data->>'userId' = ${account.id}
  `
  expect(work[0].count).toBeGreaterThan(0)
  const service = app.get(AssistanceService)
  const inbox = async (headers) =>
    (
      await http
        .get(api + '/notifications')
        .set(headers)
        .expect(200)
    ).body.items
  await service.deliver(account.id, new Date(due + 'T08:30Z'))
  expect((await inbox(owner)).some(({ title }) => title.includes('Submit the form'))).toBe(false)
  const later = new Date(due + 'T10:00Z')
  await Promise.all([service.deliver(account.id, later), service.deliver(account.id, later)])
  const notices = await inbox(owner)
  expect(notices.filter(({ title }) => title === 'Due today: Submit the form')).toHaveLength(1)
  expect(notices.find(({ title }) => title === 'Due today: Submit the form').href).toContain(
    task.id,
  )
  expect(notices.some(({ title }) => title.includes('Already submitted'))).toBe(false)
  expect((await inbox(other)).some(({ title }) => title.includes('Submit the form'))).toBe(false)
  await http
    .delete(api + '/tasks/' + task.id)
    .set(owner)
    .expect(204)
  expect(
    (await inbox(owner)).find(({ title }) => title === 'Due today: Submit the form').href,
  ).toBeUndefined()
})

test('a morning briefing uses enabled planner domains and reaches each opted-in channel once', async () => {
  const account = assistanceAccount
  const owner = { Cookie: account.cookie, Origin: origin }
  const api = '/api/v1'
  const path = api + '/assistance/preferences'
  const { body: settings } = await http.get(path).set(owner).expect(200)
  await http
    .put(path)
    .set(owner)
    .send({
      ...settings,
      enabled: true,
      email: true,
      level: 'balanced',
      quietStart: null,
      quietEnd: null,
      domains: ['tasks'],
    })
    .expect(200)
  const day = '2090-05-20'
  await http
    .post(api + '/tasks')
    .set(owner)
    .send({ title: 'Private task title', scheduledDate: day })
    .expect(201)
  await http
    .post(api + '/groceries/lists')
    .set(owner)
    .send({ title: 'Private shopping list', scheduledDate: day })
    .expect(201)
  const db = app.get(Database).client
  const user = await db.user.update({
    where: { id: account.id },
    data: { emailVerified: true },
  })
  const service = app.get(AssistanceService)
  const now = new Date(day + 'T08:15Z')
  await Promise.all([service.deliver(account.id, now), service.deliver(account.id, now)])
  const { body: inbox } = await http
    .get(api + '/notifications')
    .set(owner)
    .expect(200)
  const messages = inbox.items.filter(({ title }) => title === 'Your morning briefing')
  expect(messages).toHaveLength(1)
  expect(messages[0].lines).toEqual(['On your plan today: 1 task'])
  const dispatches = await db.assistanceDispatch.findMany({ where: { userId: account.id } })
  expect(dispatches).toHaveLength(1)
  await service.deliverEmail(dispatches[0].id, false, now)
  await service.deliverEmail(dispatches[0].id, false, now)
  const mail = app
    .get(EmailTransport)
    .testMessages()
    .filter(({ to, key }) => to === user.email && key.startsWith('assistance/'))
  expect(mail).toHaveLength(1)
  expect(mail[0].html).toContain('On your plan today: 1 task')
  expect(mail[0].html).toContain('Your morning briefing')
  expect(mail[0].html).toContain('Manage planner email')
  expect(mail[0].text).toContain('/settings/notifications')
  expect(mail[0].text).not.toContain('Private task title')
  expect(mail[0].text).not.toContain('Private shopping list')
  const current = (await http.get(path).set(owner).expect(200)).body
  await http
    .put(path)
    .set(owner)
    .send({ ...current, detailedEmailBriefings: true })
    .expect(200)
  const nextDay = '2090-05-21'
  await http
    .post(api + '/tasks')
    .set(owner)
    .send({ title: 'Detail in email', scheduledDate: nextDay, scheduledTime: '10:30' })
    .expect(201)
  const nextMorning = new Date(nextDay + 'T08:15Z')
  await service.deliver(account.id, nextMorning)
  const detailed = await db.assistanceDispatch.findFirstOrThrow({
    where: { userId: account.id, key: 'morning:' + nextDay, channel: 'email' },
  })
  const recorded = jest
    .spyOn(app.get(EmailDeliveriesRepository), 'acceptAssistance')
    .mockRejectedValueOnce(new Error('Synthetic failure after provider acceptance'))
  try {
    await expect(service.deliverEmail(detailed.id, false, nextMorning)).rejects.toThrow(
      'Synthetic failure after provider acceptance',
    )
    const interrupted = await db.assistanceDispatch.findUnique({ where: { id: detailed.id } })
    expect(interrupted.finishedAt).toBeNull()
    await service.deliverEmail(detailed.id, false, nextMorning)
  } finally {
    recorded.mockRestore()
  }
  const accepted = await db.assistanceDispatch.findUnique({ where: { id: detailed.id } })
  expect(accepted.emailState).toBe('accepted')
  expect(accepted.emailProviderId).toBe('captured:assistance/' + detailed.id)
  const attempts = app
    .get(EmailTransport)
    .testMessages()
    .filter(({ key }) => key === 'assistance/' + detailed.id)
  expect(attempts).toHaveLength(2)
  const [detailsMail] = attempts
  expect(detailsMail.subject).toBe('Your morning briefing')
  expect(detailsMail.text).toContain('10:30 · task · Detail in email')
  expect(detailsMail.text).not.toContain('Private shopping list')

  const privateDay = '2090-05-22'
  await http
    .post(api + '/tasks')
    .set(owner)
    .send({ title: 'Queued before privacy change', scheduledDate: privateDay })
    .expect(201)
  const privateMorning = new Date(privateDay + 'T08:15Z')
  await service.deliver(account.id, privateMorning)
  const queued = await db.assistanceDispatch.findFirstOrThrow({
    where: { userId: account.id, key: 'morning:' + privateDay, channel: 'email' },
  })
  const preferences = (await http.get(path).set(owner).expect(200)).body
  await http
    .put(path)
    .set(owner)
    .send({ ...preferences, detailedEmailBriefings: false })
    .expect(200)
  await service.deliverEmail(queued.id, false, privateMorning)
  const privateMail = app
    .get(EmailTransport)
    .testMessages()
    .find(({ key }) => key === 'assistance/' + queued.id)
  expect(privateMail.text).toContain('On your plan today: 1 task')
  expect(privateMail.text).not.toContain('Queued before privacy change')

  const unsubscribe = new URL(detailsMail.headers['List-Unsubscribe'].slice(1, -1)).pathname
  await http.get(unsubscribe).expect(200)
  expect((await http.get(path).set(owner).expect(200)).body.email).toBe(true)
  await http
    .post(unsubscribe.replace(/.$/, unsubscribe.endsWith('A') ? 'B' : 'A'))
    .type('form')
    .send({ 'List-Unsubscribe': 'One-Click' })
    .expect(200)
  expect((await http.get(path).set(owner).expect(200)).body.email).toBe(true)
  await http.post(unsubscribe).type('form').send({ 'List-Unsubscribe': 'One-Click' }).expect(200)
  await http.post(unsubscribe).type('form').send({ 'List-Unsubscribe': 'One-Click' }).expect(200)
  const unsubscribed = (await http.get(path).set(owner).expect(200)).body
  expect(unsubscribed).toMatchObject({ email: false, inApp: true, detailedEmailBriefings: false })
})

test('browser subscriptions are account-owned and one push is sent per active device', async () => {
  const account = assistanceAccount
  const owner = { Cookie: account.cookie, Origin: origin }
  const other = { Cookie: b.cookie, Origin: origin }
  const api = '/api/v1'
  const root = api + '/push'
  const subscriptions = root + '/subscriptions'
  const clock = new Date()
  const day = clock.toISOString().slice(0, 10)
  const now = new Date(day + 'T12:00Z')
  const deviceKeys = createECDH('prime256v1')
  deviceKeys.generateKeys()
  const input = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/' + randomUUID(),
    expirationTime: null,
    auth: randomBytes(16).toString('base64url'),
    p256dh: deviceKeys.getPublicKey().toString('base64url'),
  }
  await http.get(root + '/configuration').expect(401)
  const { body: config } = await http
    .get(root + '/configuration')
    .set(owner)
    .expect(200)
  expect(Object.keys(config)).toEqual(['publicKey'])
  await http
    .post(subscriptions)
    .set(owner)
    .send({ ...input, endpoint: 'https://fcm.googleapis.com.example.invalid/abc' })
    .expect(400)
  await http
    .post(subscriptions)
    .set(owner)
    .send({ ...input, expirationTime: 1 })
    .expect(400)
  const {
    body: { id },
  } = await http.post(subscriptions).set(owner).send(input).expect(201)
  await http
    .delete(subscriptions + '/' + id)
    .set(other)
    .expect(204)
  expect(
    (
      await http
        .get(subscriptions + '/' + id)
        .set(owner)
        .expect(200)
    ).body.registered,
  ).toBe(true)
  expect(
    (
      await http
        .get(subscriptions + '/' + id)
        .set(other)
        .expect(200)
    ).body.registered,
  ).toBe(false)
  await http.post(subscriptions).set(other).send(input).expect(409)
  await http
    .post(subscriptions)
    .set(owner)
    .send({
      ...input,
      endpoint: 'https://updates.push.services.mozilla.com/wpush/v2/' + randomUUID(),
    })
    .expect(201)

  const { body: invalid } = await http
    .post(subscriptions)
    .set(owner)
    .send({
      ...input,
      endpoint: 'https://web.push.apple.com/' + randomUUID(),
    })
    .expect(201)

  const path = api + '/assistance/preferences'
  const { body: settings } = await http.get(path).set(owner).expect(200)
  await http
    .put(path)
    .set(owner)
    .send({
      ...settings,
      enabled: true,
      inApp: false,
      email: false,
      push: true,
      level: 'essential',
      quietStart: null,
      quietEnd: null,
    })
    .expect(200)
  const { body: task } = await http
    .post(api + '/tasks')
    .set(owner)
    .send({
      title: 'A private push task',
      deadline: day,
    })
    .expect(201)
  const service = app.get(AssistanceService)
  await service.deliver(account.id, now)
  const db = app.get(Database).client
  const record = await db.assistanceDispatch.findFirstOrThrow({
    where: {
      userId: account.id,
      channel: 'push',
      key: { startsWith: 'deadline-today:' + task.id },
    },
  })
  const transport = app.get(PushTransport)
  const send = transport.send.bind(transport)
  let shouldRetry = true
  const mock = jest.spyOn(transport, 'send').mockImplementation((device, dispatchId, ttl) => {
    if (device.id === invalid.id) return Promise.resolve('invalid')
    if (device.id === id && shouldRetry) {
      shouldRetry = false
      return Promise.resolve('retry')
    }
    return send(device, dispatchId, ttl)
  })
  try {
    await expect(service.deliverPush(record.id, false, now)).rejects.toThrow(
      'temporarily unavailable',
    )
    await service.deliverPush(record.id, false, now)
    await service.deliverPush(record.id, false, now)
  } finally {
    mock.mockRestore()
  }
  expect(
    (
      await http
        .get(subscriptions + '/' + invalid.id)
        .set(owner)
        .expect(200)
    ).body.registered,
  ).toBe(false)
  const sent = transport.testMessages().filter(({ dispatchId }) => dispatchId === record.id)
  expect(sent).toHaveLength(2)
  expect(new Set(sent.map(({ deviceId }) => deviceId)).size).toBe(2)
  expect((await service.pushNotice(account.id, record.id, now)).href).toContain(task.id)
  await http
    .get(api + '/assistance/push/notice/' + record.id)
    .set(other)
    .expect(404)
  await http
    .put(api + '/tasks/' + task.id + '/completion')
    .set(owner)
    .send({ completed: true })
    .expect(200)
  await expect(service.pushNotice(account.id, record.id, now)).rejects.toThrow(
    'Notification unavailable',
  )
  await http
    .delete(subscriptions + '/' + id)
    .set(owner)
    .expect(204)
  expect(
    (
      await http
        .get(subscriptions + '/' + id)
        .set(owner)
        .expect(200)
    ).body.registered,
  ).toBe(false)
})

test('a manual reminder suppresses only the equivalent automatic workout alert', async () => {
  const account = assistanceAccount
  const owner = { Cookie: account.cookie, Origin: origin }
  const api = '/api/v1'
  const path = api + '/assistance/preferences'
  const { body: settings } = await http.get(path).set(owner).expect(200)
  await http
    .put(path)
    .set(owner)
    .send({
      ...settings,
      enabled: true,
      inApp: true,
      email: false,
      push: false,
      level: 'balanced',
      domains: ['fitness'],
      quietStart: null,
      quietEnd: null,
    })
    .expect(200)
  const day = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
  const create = async (title) =>
    (
      await http
        .post(api + '/fitness/plans')
        .set(owner)
        .send({ title, date: day, time: '12:00', duration: 30 })
        .expect(201)
    ).body
  const duplicate = await create('Manually scheduled workout')
  const separate = await create('Workout with a later manual alert')
  for (const [plan, offsetMinutes] of [
    [duplicate, 30],
    [separate, 10],
  ]) {
    await http
      .post(api + '/reminders')
      .set(owner)
      .send({ source: 'workout', sourceId: plan.id, offsetMinutes, inApp: true, email: false })
      .expect(201)
  }
  // Exercise overlap before reconciliation materialises the relevant attempt.
  await app.get(Database).client.reminderDelivery.deleteMany({
    where: { reminder: { userId: account.id, sourceId: duplicate.id } },
  })
  await app.get(AssistanceService).deliver(account.id, new Date(day + 'T11:32Z'))
  const { body: inbox } = await http
    .get(api + '/notifications')
    .set(owner)
    .expect(200)
  expect(inbox.items.map(({ title }) => title)).toContain('Coming up: ' + separate.title)
  expect(inbox.items.map(({ title }) => title)).not.toContain('Coming up: ' + duplicate.title)
})
