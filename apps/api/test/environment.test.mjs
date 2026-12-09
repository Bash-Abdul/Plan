import { loadEnvironment } from '../dist/config/environment.js'

const env = {
  NODE_ENV: 'test',
  DATABASE_URL: 'postgresql://localhost/dayfold_test',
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
