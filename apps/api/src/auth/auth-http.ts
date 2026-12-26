import {
  BadRequestException,
  InternalServerErrorException,
  PreconditionFailedException,
} from '@nestjs/common'
import express from 'express'
import type { Express, Request, Response } from 'express'
import type { Environment } from '../config/environment.js'
import { AUTH_PATH } from '../http/api-paths.js'
import type { Auth } from './auth.factory.js'
import {
  authenticationHeaders,
  enforceWriteOrigin,
  rejectMixedCredentials,
} from './request-credentials.js'

export function mountAuthRoutes(server: Express, auth: Auth, env: Environment): void {
  // Better Auth consumes a Fetch Request. Keep the original bytes and bound the
  // stream before handing it over, including requests without Content-Length.
  const raw = express.raw({ type: () => true, limit: env.bodyLimitBytes, inflate: false })
  server.all(
    `${AUTH_PATH}/{*path}`,
    (request: Request, _response: Response, next: express.NextFunction): void => {
      rejectMixedCredentials(request)
      if (request.get('cookie') || request.get('authorization') || request.get('origin')) {
        enforceWriteOrigin(request, env.trustedOrigins)
      }
      next()
    },
    raw,
    async (
      request: Request<Record<string, string>, unknown, unknown>,
      response: Response,
    ): Promise<void> => {
      const hasBody = request.method !== 'GET' && request.method !== 'HEAD'
      const headers = authenticationHeaders(request)
      const profileUpdate =
        request.method === 'POST' && request.path.replace(/\/$/, '') === AUTH_PATH + '/update-user'
      const authRequest = new Request(env.baseUrl + request.originalUrl, {
        method: request.method,
        headers,
        body: hasBody && Buffer.isBuffer(request.body) ? Uint8Array.from(request.body) : undefined,
      })
      if (authRequest.body && request.is('application/json')) {
        let body: unknown
        try {
          body = await authRequest.clone().json()
        } catch {
          throw new BadRequestException('Malformed JSON')
        }
        if (profileUpdate && typeof body === 'object' && body !== null && 'name' in body) {
          const { name } = body
          if (typeof name !== 'string' || !name.trim() || name.length > 100) {
            throw new BadRequestException('Invalid display name')
          }
        }
      }
      const expectedAccount = request.get('X-Dayfold-Account')
      if (profileUpdate && expectedAccount !== undefined) {
        const session = await auth.api.getSession({ headers })
        if (session && session.user.id !== expectedAccount) {
          throw new PreconditionFailedException('The signed-in account has changed')
        }
      }
      const result = await auth.handler(authRequest)
      if (result.status >= 500) {
        request.log.error(
          { component: 'auth', statusCode: result.status },
          'Authentication handler failed',
        )
        throw new InternalServerErrorException()
      }
      for (const [name, value] of result.headers) {
        if (name !== 'set-cookie') response.setHeader(name, value)
      }
      const cookies = result.headers.getSetCookie()
      if (cookies.length) response.setHeader('set-cookie', cookies)
      if (result.status === 429) {
        request.log.warn({ component: 'auth' }, 'Authentication rate limit reached')
        const retryAfter = result.headers.get('Retry-After') ?? result.headers.get('X-Retry-After')
        if (retryAfter && /^\d+$/.test(retryAfter)) response.setHeader('Retry-After', retryAfter)
        response.removeHeader('Content-Length')
        response.status(429).json({
          statusCode: 429,
          message: 'Too many requests',
          requestId: request.id,
        })
        return
      }
      response.status(result.status).end(Buffer.from(await result.arrayBuffer()))
    },
  )
}
