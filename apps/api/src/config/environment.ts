import { createECDH } from 'node:crypto'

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
  databasePoolMax: number
  queuePoolMax: number
  queueRetentionSeconds: number
  workerHealthPort: number | null
  secret: string
  baseUrl: string
  trustedOrigins: readonly string[]
  port: number
  bodyLimitBytes: number
  workerConcurrency: number
  push: PushConfiguration | null
  email: {
    provider: 'capture' | 'resend'
    key?: string
    webhook?: string
    from: string
    webOrigin: string
  }
}

export interface PushConfiguration {
  subject: string
  publicKey: string
  privateKey: string
}

function pushConfiguration(env: NodeJS.ProcessEnv): PushConfiguration | null {
  const {
    WEB_PUSH_SUBJECT: subject,
    WEB_PUSH_PUBLIC_KEY: publicKey,
    WEB_PUSH_PRIVATE_KEY: privateKey,
  } = env
  if (!subject && !publicKey && !privateKey) return null
  if (!subject || !/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/.test(subject))
    throw new EnvironmentError('WEB_PUSH_SUBJECT must be a mailto contact URI')
  if (
    !publicKey ||
    !privateKey ||
    !/^[A-Za-z0-9_-]{87}$/.test(publicKey) ||
    !/^[A-Za-z0-9_-]{43}$/.test(privateKey)
  )
    throw new EnvironmentError('Configure both WEB_PUSH keys in base64url format')
  try {
    const key = createECDH('prime256v1')
    key.setPrivateKey(Buffer.from(privateKey, 'base64url'))
    if (key.getPublicKey().toString('base64url') === publicKey)
      return { subject, publicKey, privateKey }
  } catch {
    // OpenSSL diagnostics can contain configuration values.
  }
  throw new EnvironmentError('WEB_PUSH keys must be a valid VAPID key pair')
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
  const connection = url(databaseUrl, 'DATABASE_URL', ['postgresql:', 'postgres:'])
  if (production && (!connection.username || !connection.pathname.slice(1)))
    throw new EnvironmentError('DATABASE_URL must identify a database and runtime role')
  const databasePoolMax = integer(env.DATABASE_POOL_MAX ?? '8', 'DATABASE_POOL_MAX', 1, 40)
  const queuePoolMax = integer(env.QUEUE_POOL_MAX ?? '4', 'QUEUE_POOL_MAX', 2, 20)
  const queueRetentionSeconds = integer(
    env.QUEUE_RETENTION_SECONDS ?? '604800',
    'QUEUE_RETENTION_SECONDS',
    86400,
    2592000,
  )
  const workerHealthPort = env.WORKER_HEALTH_PORT
    ? integer(env.WORKER_HEALTH_PORT, 'WORKER_HEALTH_PORT', 1, 65535)
    : null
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
  const provider = env.EMAIL_PROVIDER ?? (production ? 'resend' : 'capture')
  if (
    (provider !== 'capture' && provider !== 'resend') ||
    (mode === 'test' && provider !== 'capture') ||
    (production && provider !== 'resend')
  ) {
    throw new EnvironmentError('EMAIL_PROVIDER is invalid for this environment')
  }
  const key = provider === 'resend' ? required(env, 'RESEND_API_KEY') : undefined
  if (key && !/^re_[a-zA-Z0-9_-]+$/.test(key))
    throw new EnvironmentError('RESEND_API_KEY has an invalid format')
  const webhook = production
    ? required(env, 'RESEND_WEBHOOK_SECRET')
    : env.RESEND_WEBHOOK_SECRET || undefined
  if (webhook && !/^whsec_[A-Za-z0-9+/=]+$/.test(webhook))
    throw new EnvironmentError('RESEND_WEBHOOK_SECRET has an invalid format')
  const from =
    provider === 'resend' ? required(env, 'EMAIL_FROM') : 'Dayfold <test@example.invalid>'
  if (!/^(?:[^<>\r\n]+ <)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/.test(from))
    throw new EnvironmentError('EMAIL_FROM must be a sender email address')
  const webOrigin = origin(env.WEB_APP_ORIGIN ?? webOrigins[0], 'WEB_APP_ORIGIN', production)
  if (!webOrigins.includes(webOrigin))
    throw new EnvironmentError('WEB_APP_ORIGIN must appear in WEB_ORIGINS')
  const workerConcurrency = integer(env.WORKER_CONCURRENCY ?? '2', 'WORKER_CONCURRENCY', 1, 16)
  return {
    mode,
    databaseUrl,
    databasePoolMax,
    queuePoolMax,
    queueRetentionSeconds,
    workerHealthPort,
    secret,
    baseUrl,
    trustedOrigins,
    port,
    logLevel,
    bodyLimitBytes,
    workerConcurrency,
    push: pushConfiguration(env),
    email: { provider, key, webhook, from, webOrigin },
  }
}
