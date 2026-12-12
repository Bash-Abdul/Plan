import {
  Inject,
  Injectable,
  PreconditionFailedException,
  UnauthorizedException,
} from '@nestjs/common'
import type { Response } from 'express'
import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { ENV } from '../config/environment.js'
import type { Environment } from '../config/environment.js'
import { API_PREFIX } from '../http/api-paths.js'
import { AccountRateLimit } from './account-rate-limit.js'
import { AUTH } from './auth.factory.js'
import type { Auth } from './auth.factory.js'
import type { AuthenticatedRequest } from './auth.types.js'
import {
  authenticationHeaders,
  enforceWriteOrigin,
  rejectMixedCredentials,
} from './request-credentials.js'

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(AUTH) private readonly auth: Auth,
    @Inject(ENV) private readonly env: Environment,
    private readonly limits: AccountRateLimit,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>()
    rejectMixedCredentials(request)
    const session = await this.auth.api.getSession({ headers: authenticationHeaders(request) })
    if (!session) throw new UnauthorizedException()
    enforceWriteOrigin(request, this.env.trustedOrigins)
    const expectedAccount = request.get('X-Dayfold-Account')
    if (expectedAccount !== undefined && expectedAccount !== session.user.id) {
      throw new PreconditionFailedException('The signed-in account has changed')
    }
    const { id, name, email, emailVerified } = session.user
    const isRead = request.method === 'GET' || request.method === 'HEAD'
    const path = request.path
    const policy =
      path === '/' + API_PREFIX + '/users/me/account' ||
      path === '/' + API_PREFIX + '/users/me/export'
        ? 'accountData'
        : request.method === 'POST' && path === '/' + API_PREFIX + '/reminders'
          ? 'reminder'
          : path.startsWith('/' + API_PREFIX + '/notifications')
            ? 'inbox'
            : isRead
              ? 'read'
              : 'write'
    this.limits.enforce(id, policy, context.switchToHttp().getResponse<Response>())
    request.identity = { id, name, email, emailVerified }
    return true
  }
}
