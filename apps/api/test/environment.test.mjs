import { createECDH } from 'node:crypto'
import { loadEnvironment } from '../dist/config/environment.js'

const env = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://dayfold@localhost/dayfold_test',
  BETTER_AUTH_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'example-test-secret-with-at-least-32-characters',
  WEB_ORIGINS: 'http://localhost:5173',
}

test('validates exact origins and includes the API origin', () => {
  expect(loadEnvironment(env).trustedOrigins).toEqual([
    'http://localhost:3000',
    'http://localhost:5173',
  ])
  expect(() => loadEnvironment({ ...env, WEB_ORIGINS: '*' })).toThrow('WEB_ORIGINS')
  expect(() => loadEnvironment({ ...env, WEB_ORIGINS: 'https://example.com/path' })).toThrow(
    'exact origins',
  )
})

test('rejects unsafe production and malformed connection settings', () => {
  expect(() => loadEnvironment({ ...env, NODE_ENV: 'production' })).toThrow('BETTER_AUTH_URL')
  expect(() => loadEnvironment({ ...env, BETTER_AUTH_SECRET: 'short' })).toThrow('32 characters')
  expect(() => loadEnvironment({ ...env, DATABASE_URL: 'http://localhost' })).toThrow(
    'DATABASE_URL',
  )
  expect(() => loadEnvironment({ ...env, PORT: '65536' })).toThrow('PORT')
})

test('rejects weak secrets and invalid request limits without echoing values', () => {
  const weakSecret = 'a'.repeat(64)
  expect(() => loadEnvironment({ ...env, BETTER_AUTH_SECRET: weakSecret })).toThrow(
    'randomly generated secret',
  )
  for (const value of ['0', '3e4', '1024.5', '1048577']) {
    expect(() => loadEnvironment({ ...env, API_BODY_LIMIT_BYTES: value })).toThrow(
      'API_BODY_LIMIT_BYTES must be an integer',
    )
  }
  const connection = 'https://private-user:private-secret@example.com'
  expect(() => loadEnvironment({ ...env, DATABASE_URL: connection })).toThrow(
    /^DATABASE_URL must be a valid postgresql: or postgres: URL$/,
  )
  expect(loadEnvironment({ ...env, API_BODY_LIMIT_BYTES: '4096' }).bodyLimitBytes).toBe(4096)
})

test('accepts exact production HTTPS origins and deduplicates them', () => {
  const config = loadEnvironment({
    ...env,
    NODE_ENV: 'production',
    BETTER_AUTH_URL: 'https://api.example.com',
    WEB_ORIGINS: 'https://web.example.com, https://api.example.com',
    RESEND_API_KEY: 're_fake_test_key',
    RESEND_WEBHOOK_SECRET: 'whsec_fake',
    EMAIL_FROM: 'Dayfold <test@example.invalid>',
  })
  expect(config.trustedOrigins).toEqual(['https://api.example.com', 'https://web.example.com'])
  expect(() =>
    loadEnvironment({
      ...env,
      NODE_ENV: 'production',
      BETTER_AUTH_URL: 'https://api.example.com',
    }),
  ).toThrow('WEB_ORIGINS')
})

test('requires an explicit valid sender and safe frontend URL, and prevents live email in tests', () => {
  expect(loadEnvironment(env).email.provider).toBe('capture')
  expect(() => loadEnvironment({ ...env, EMAIL_PROVIDER: 'resend' })).toThrow('EMAIL_PROVIDER')
  expect(() => loadEnvironment({ ...env, WEB_APP_ORIGIN: 'https://other.example' })).toThrow(
    'WEB_ORIGINS',
  )
  expect(() => loadEnvironment({ ...env, WORKER_CONCURRENCY: '0' })).toThrow('WORKER_CONCURRENCY')
})

test('optional Web Push configuration requires a matching VAPID pair', () => {
  const vapid = createECDH('prime256v1')
  vapid.generateKeys()
  const pushEnv = {
    WEB_PUSH_SUBJECT: 'mailto:push@example.invalid',
    WEB_PUSH_PUBLIC_KEY: vapid.getPublicKey().toString('base64url'),
    WEB_PUSH_PRIVATE_KEY: Buffer.from(
      vapid.getPrivateKey().toString('hex').padStart(64, '0'),
      'hex',
    ).toString('base64url'),
  }
  expect(loadEnvironment(env).push).toBeNull()
  expect(loadEnvironment({ ...env, ...pushEnv }).push?.publicKey).toBe(pushEnv.WEB_PUSH_PUBLIC_KEY)
  expect(() =>
    loadEnvironment({ ...env, ...pushEnv, WEB_PUSH_PRIVATE_KEY: 'A'.repeat(43) }),
  ).toThrow('valid VAPID key pair')
})

test('production requires email webhook verification and explicit connection identity', () => {
  const production = {
    ...env,
    NODE_ENV: 'production',
    BETTER_AUTH_URL: 'https://api.example.com',
    WEB_ORIGINS: 'https://web.example.com',
    RESEND_API_KEY: 're_test_fixture',
    EMAIL_FROM: 'Dayfold <sender@example.invalid>',
  }
  expect(() => loadEnvironment(production)).toThrow('RESEND_WEBHOOK_SECRET')
  const valid = { ...production, RESEND_WEBHOOK_SECRET: 'whsec_valid' }
  expect(loadEnvironment(valid)).toMatchObject({
    databasePoolMax: 8,
    queuePoolMax: 4,
    queueRetentionSeconds: 604800,
  })
  expect(() =>
    loadEnvironment({ ...valid, DATABASE_URL: 'postgresql://db.example.com/dayfold' }),
  ).toThrow('runtime role')
  expect(() => loadEnvironment({ ...valid, DATABASE_POOL_MAX: '0' })).toThrow('DATABASE_POOL_MAX')
  expect(() => loadEnvironment({ ...valid, QUEUE_POOL_MAX: '400' })).toThrow('QUEUE_POOL_MAX')
  expect(() => loadEnvironment({ ...valid, QUEUE_RETENTION_SECONDS: '15' })).toThrow(
    'QUEUE_RETENTION_SECONDS',
  )
})
