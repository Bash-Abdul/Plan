import { BadRequestException, ForbiddenException } from '@nestjs/common'
import { fromNodeHeaders } from 'better-auth/node'
import type { Request } from 'express'
import { CLIENT_ADDRESS_HEADER } from './auth.factory.js'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

export function rejectMixedCredentials(request: Request): void {
  if (request.get('cookie') && request.get('authorization')) {
    throw new BadRequestException('Supply either cookies or an authorization header')
  }
}

export function enforceWriteOrigin(request: Request, trustedOrigins: readonly string[]): void {
  if (SAFE_METHODS.has(request.method)) return
  const origin = request.get('origin')
  if (origin && trustedOrigins.includes(origin)) return
  const bearerOnly =
    /^Bearer\s+\S+$/i.test(request.get('authorization') ?? '') && !request.get('cookie')
  if (!origin && bearerOnly) return
  throw new ForbiddenException('Untrusted request origin')
}

export function authenticationHeaders(request: Request): Headers {
  const headers = fromNodeHeaders(request.headers)
  // A client-supplied header cannot influence rate-limit keys or session IP metadata.
  headers.delete(CLIENT_ADDRESS_HEADER)
  if (request.socket.remoteAddress) headers.set(CLIENT_ADDRESS_HEADER, request.socket.remoteAddress)
  return headers
}
