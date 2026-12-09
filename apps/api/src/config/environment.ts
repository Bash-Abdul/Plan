export const ENV = Symbol('ENV')

export class EnvironmentError extends Error {}

const MODES = ['development', 'test', 'production'] as const
const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const
const DEFAULT_BODY_LIMIT_BYTES = 32 * 1024
const MAX_BODY_LIMIT_BYTES = 1024 * 1024

export interface Environment {
  mode: (typeof MODES)[number]
  logLevel: (typeof LOG_LEVELS)[number]
  databaseUrl: string
  secret: string
  baseUrl: string
  trustedOrigins: readonly string[]
  port: number
  bodyLimitBytes: number
}

function required(env: NodeJS.ProcessEnv, key: string): string {
  const value = env[key]
  if (!value?.trim()) throw new EnvironmentError(`${key} is required`)
  return value
}

function url(value: string, key: string, protocols: readonly string[]): URL {
  const parsed = URL.parse(value)
  if (parsed?.hostname && protocols.includes(parsed.protocol)) return parsed
  throw new EnvironmentError(`${key} must be a valid ${protocols.join(' or ')} URL`)
}

function origin(value: string, key: string, production: boolean): string {
  const parsed = url(value, key, production ? ['https:'] : ['http:', 'https:'])
  if (parsed.origin !== value) throw new EnvironmentError(`${key} must contain exact origins`)
  return parsed.origin
}

function integer(value: string, key: string, min: number, max: number): number {
  const number = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(number) || number < min || number > max) {
    throw new EnvironmentError(`${key} must be an integer between ${min} and ${max}`)
  }
  return number
}

export function loadEnvironment(env: NodeJS.ProcessEnv): Environment {
  const mode = MODES.find((option) => option === (env.NODE_ENV ?? 'development'))
  if (!mode) throw new EnvironmentError('Invalid NODE_ENV')
  const production = mode === 'production'

  const databaseUrl = required(env, 'DATABASE_URL')
  url(databaseUrl, 'DATABASE_URL', ['postgresql:', 'postgres:'])
  const secret = required(env, 'BETTER_AUTH_SECRET')
  if (secret !== secret.trim() || secret.length < 32 || new Set(secret).size < 12) {
    throw new EnvironmentError(
      'BETTER_AUTH_SECRET must be a randomly generated secret of at least 32 characters',
    )
  }

  const baseUrl = origin(required(env, 'BETTER_AUTH_URL'), 'BETTER_AUTH_URL', production)
  const webOrigins = required(env, 'WEB_ORIGINS')
    .split(',')
    .map((value) => origin(value.trim(), 'WEB_ORIGINS', production))
  const trustedOrigins = [...new Set([baseUrl, ...webOrigins])]

  const logLevel = LOG_LEVELS.find(
    (level) => level === (env.LOG_LEVEL ?? (mode === 'test' ? 'silent' : 'info')),
  )
  if (!logLevel) throw new EnvironmentError('Invalid LOG_LEVEL')
  const port = integer(env.PORT ?? '3000', 'PORT', 1, 65535)
  const bodyLimitBytes = integer(
    env.API_BODY_LIMIT_BYTES ?? String(DEFAULT_BODY_LIMIT_BYTES),
    'API_BODY_LIMIT_BYTES',
    1024,
    MAX_BODY_LIMIT_BYTES,
  )
  return { mode, databaseUrl, secret, baseUrl, trustedOrigins, port, logLevel, bodyLimitBytes }
}
