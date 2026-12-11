import { randomBytes, randomUUID } from 'node:crypto'
import request from 'supertest'
import { createApp } from '../dist/app.js'
import { RemindersService } from '../dist/reminders/reminders.service.js'
import { Database } from '../dist/database/database.service.js'

const origin = 'http://localhost:5173'
let app
let http
let a
let b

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
  Object.assign(process.env, {
    DATABASE_URL: target.href,
    BETTER_AUTH_URL: 'http://localhost:3000',
    BETTER_AUTH_SECRET: randomBytes(32).toString('hex'),
    WEB_ORIGINS: origin,
    WEB_APP_ORIGIN: origin,
    EMAIL_PROVIDER: 'capture',
    LOG_LEVEL: 'silent',
  })
  app = await createApp()
  await app.init()
  http = request(app.getHttpServer())
  a = await register()
  b = await register()
})

afterAll(async () => {
  if (!app) return
  try {
    await app
      .get(Database)
      .client.user.deleteMany({ where: { id: { in: [a?.id, b?.id].filter(Boolean) } } })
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
