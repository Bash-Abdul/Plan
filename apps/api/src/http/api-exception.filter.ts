import { Catch, HttpException } from '@nestjs/common'
import type { ArgumentsHost, ExceptionFilter } from '@nestjs/common'
import type { Request, Response } from 'express'
import { failureDiagnostics } from './failure-diagnostics.js'

type ErrorDetails = { statusCode: number; message: string | string[] }

function publicError(error: unknown): ErrorDetails {
  if (error instanceof HttpException) {
    const statusCode = error.getStatus()
    if (statusCode >= 500 && statusCode !== 503)
      return { statusCode, message: 'Internal server error' }
    if (statusCode === 503) return { statusCode, message: 'Service unavailable' }
    const body = error.getResponse()
    const message = typeof body === 'string' ? body : 'message' in body ? body.message : undefined
    if (typeof message === 'string') return { statusCode, message }
    if (Array.isArray(message) && message.every((item) => typeof item === 'string')) {
      return { statusCode, message }
    }
    return { statusCode, message: 'Request failed' }
  }

  if (error instanceof Error && 'type' in error) {
    switch (error.type) {
      case 'entity.parse.failed':
        return { statusCode: 400, message: 'Malformed JSON' }
      case 'entity.too.large':
        return { statusCode: 413, message: 'Request body too large' }
      case 'encoding.unsupported':
      case 'charset.unsupported':
        return { statusCode: 415, message: 'Unsupported request encoding' }
      case 'request.aborted':
      case 'request.size.invalid':
        return { statusCode: 400, message: 'Invalid request body' }
    }
  }
  return { statusCode: 500, message: 'Internal server error' }
}

export function sendApiError(error: unknown, request: Request, response: Response): void {
  const details = publicError(error)
  if (details.statusCode === 500 || response.headersSent) {
    request.log.error(
      { ...failureDiagnostics(error), statusCode: details.statusCode },
      'Unhandled API error',
    )
  }
  if (response.headersSent) {
    response.end()
    return
  }
  response.status(details.statusCode).json({ ...details, requestId: request.id })
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp()
    sendApiError(error, http.getRequest<Request>(), http.getResponse<Response>())
  }
}
