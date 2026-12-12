import { randomBytes, randomUUID } from 'node:crypto'
import request from 'supertest'
import { createApp } from '../dist/app.js'
import { Database } from '../dist/database/database.service.js'
import { JobQueue } from '../dist/jobs/job-queue.js'
import { AssistanceService } from '../dist/assistance/assistance.service.js'
import { EmailTransport } from '../dist/email/email-transport.js'

const origin = 'http://localhost:5173'
const path = '/api/v1/users/me'
const password = 'Disposable account password long enough'
let app
let http
const fixtureIds = []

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
})

afterAll(async () => {
  if (!app) return
  try {
    await app.get(Database).client.user.deleteMany({ where: { id: { in: fixtureIds } } })
  } finally {
    await app.close()
  }
})

async function register() {
  const { body, headers } = await http
    .post('/api/v1/auth/sign-up/email')
    .set('Origin', origin)
    .send({ name: 'Isolated fixture', email: randomUUID() + '@example.invalid', password })
    .expect(200)
  const owner = body.user.id
  fixtureIds.push(owner)
  const cookie = headers['set-cookie'][0].split(';')[0]
  return { owner, headers: { Cookie: cookie, Origin: origin, 'X-Dayfold-Account': owner } }
}

test('export is scoped and deletion requires reauthentication and clears queued work', async () => {
  const a = await register()
  const b = await register()
  const db = app.get(Database).client
  await http.post('/api/v1/tasks').set(a.headers).send({ title: 'First fixture task' }).expect(201)
  await http
    .post('/api/v1/tasks')
    .set(b.headers)
    .send({ title: 'A separate fixture task' })
    .expect(201)
  await db.moneyEntry.create({
    data: {
      userId: a.owner,
      title: 'Payment history',
      kind: 'income',
      date: '2026-12-01',
      currency: 'GBP',
      amountMinor: 9007199254740993n,
    },
  })
  const dispatch = await db.assistanceDispatch.create({
    data: {
      userId: a.owner,
      key: 'fixture',
      channel: 'email',
      expiresAt: new Date(Date.now() + 60_000),
    },
  })
  const jobs = app.get(JobQueue)
  await jobs.send('assistance-email', { id: dispatch.id }, { id: dispatch.id })
  await jobs.send('assistance-evaluate', { userId: b.owner })
  await http.get(path + '/export').expect(401)
  const archive = await http
    .get(path + '/export')
    .set(a.headers)
    .expect(200)
  expect(archive.headers['cache-control']).toBe('no-store')
  expect(archive.headers['content-disposition']).toContain('attachment')
  expect(archive.body.format).toBe('dayfold.account')
  expect(archive.body.data.tasks.map(({ title }) => title)).toEqual(['First fixture task'])
  expect(archive.body.data.moneyEntries[0].amountMinor).toBe('9007199254740993')
  expect(archive.text).not.toMatch(/"password"|"token"|"p256dh"|"refreshToken"/)

  const confirm = { password, confirmation: 'DELETE' }
  await http
    .delete(path + '/account')
    .set({ ...a.headers, Origin: 'https://other.example' })
    .send(confirm)
    .expect(403)
  await http
    .delete(path + '/account')
    .set({ ...a.headers, 'X-Dayfold-Account': b.owner })
    .send(confirm)
    .expect(412)
  await http
    .delete(path + '/account')
    .set(a.headers)
    .send({ ...confirm, confirmation: 'no' })
    .expect(400)
  await http
    .delete(path + '/account')
    .set(a.headers)
    .send({ ...confirm, password: 'Incorrect password' })
    .expect(403)
  await http
    .delete(path + '/account')
    .set(a.headers)
    .send(confirm)
    .expect(204)
  await http.get(path).set(a.headers).expect(401)
  await http.get(path).set(b.headers).expect(200)
  expect(await db.task.count({ where: { userId: a.owner } })).toBe(0)
  expect(await db.assistanceDispatch.count({ where: { userId: a.owner } })).toBe(0)
  expect(await jobs.jobState('assistance-email', dispatch.id)).toBeNull()
  const before = app.get(EmailTransport).testMessages().length
  await app.get(AssistanceService).deliverEmail(dispatch.id, true)
  expect(app.get(EmailTransport).testMessages()).toHaveLength(before)
})

test('a retryable job does not block unrelated queued work', async () => {
  const queue = app.get(JobQueue)
  const recovery = randomUUID()
  const independent = randomUUID()
  let attempts = 0
  await queue.work('assistance-evaluate', async ({ userId }) => {
    if (userId === recovery && ++attempts === 1) throw new Error('Synthetic retry')
  })
  const recoveryId = randomUUID()
  const independentId = randomUUID()
  await queue.send(
    'assistance-evaluate',
    { userId: recovery },
    {
      id: recoveryId,
      retryLimit: 1,
      retryDelay: 1,
    },
  )
  await queue.send('assistance-evaluate', { userId: independent }, { id: independentId })
  const deadline = Date.now() + 8_000
  while (Date.now() < deadline) {
    if (
      (await queue.jobState('assistance-evaluate', independentId)) === 'completed' &&
      (await queue.jobState('assistance-evaluate', recoveryId)) === 'completed'
    )
      break
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  expect(await queue.jobState('assistance-evaluate', independentId)).toBe('completed')
  expect(await queue.jobState('assistance-evaluate', recoveryId)).toBe('completed')
  expect(attempts).toBe(2)
}, 12_000)
