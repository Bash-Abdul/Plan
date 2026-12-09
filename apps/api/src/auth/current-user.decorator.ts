import { createParamDecorator, UnauthorizedException } from '@nestjs/common'
import type { ExecutionContext } from '@nestjs/common'
import type { AuthenticatedRequest, Identity } from './auth.types.js'

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): Identity => {
    const { identity } = context.switchToHttp().getRequest<AuthenticatedRequest>()
    if (!identity) throw new UnauthorizedException()
    return identity
  },
)
