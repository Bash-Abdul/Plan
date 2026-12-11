import { betterAuth } from 'better-auth'
import { bearer } from 'better-auth/plugins'
import { prismaAdapter } from '@better-auth/prisma-adapter'
import type { Logger } from 'pino'
import type { Environment } from '../config/environment.js'
import type { Database } from '../database/database.service.js'
import type { EmailService } from '../email/email.service.js'
import { AUTH_PATH } from '../http/api-paths.js'
import { failureDiagnostics } from '../http/failure-diagnostics.js'

export const AUTH = Symbol('AUTH')
export const CLIENT_ADDRESS_HEADER = 'x-dayfold-client-address'

function authOptions(db: Database, env: Environment, logger: Logger, email: EmailService) {
  return {
    database: prismaAdapter(db.client, { provider: 'postgresql', transaction: true }),
    baseURL: env.baseUrl,
    basePath: AUTH_PATH,
    secret: env.secret,
    trustedOrigins: [...env.trustedOrigins],
    advanced: {
      useSecureCookies: env.mode === 'production',
      trustedProxyHeaders: false,
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: false,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 1800,
      onPasswordReset: ({ user }: { user: { email: string; emailVerified: boolean } }) => {
        if (user.emailVerified) email.passwordChanged(user.email)
        return Promise.resolve()
      },
      sendResetPassword: ({ user, url }: { user: { email: string }; url: string }) => {
        email.accountLink('reset', user.email, url)
        return Promise.resolve()
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      expiresIn: 3600,
      autoSignInAfterVerification: false,
      sendVerificationEmail: ({ user, url }: { user: { email: string }; url: string }) => {
        email.accountLink('verify', user.email, url)
        return Promise.resolve()
      },
    },
    plugins: [bearer({ requireSignature: true })],
    rateLimit: {
      enabled: true,
      storage: 'memory' as const,
      customRules: {
        '/request-password-reset': { window: 60, max: 3 },
        '/send-verification-email': { window: 60, max: 3 },
        '/reset-password': { window: 60, max: 5 },
      },
    },
    // Keep unexpected errors out of Better Call's raw console fallback.
    onAPIError: { throw: true },
    logger: {
      level: 'warn' as const,
      log: (
        level: 'error' | 'warn' | 'info' | 'debug',
        _message: string,
        ...args: unknown[]
      ): void => {
        // Library messages and arguments can contain credential or account data.
        const error = args.find((argument) => argument instanceof Error)
        logger[level](
          { component: 'auth', ...(error ? failureDiagnostics(error) : {}) },
          'Better Auth diagnostic',
        )
      },
    },
  }
}

export type Auth = ReturnType<typeof betterAuth<ReturnType<typeof authOptions>>>

export function createAuth(
  db: Database,
  env: Environment,
  logger: Logger,
  email: EmailService,
): Auth {
  return betterAuth(authOptions(db, env, logger, email))
}
