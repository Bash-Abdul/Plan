import { randomUUID } from 'node:crypto'
import pino from 'pino'
import type { Logger } from 'pino'
import { pinoHttp } from 'pino-http'
import type { HttpLogger } from 'pino-http'
import type { Environment } from '../config/environment.js'

export const API_LOGGER = Symbol('API_LOGGER')

export function createLogger(env: Environment): Logger {
  return pino({
    level: env.logLevel,
    redact: {
      paths: [
        'req.headers',
        'req.body',
        'req.url',
        'res.headers',
        'res.body',
        'err.stack',
        'err.cause',
      ],
      remove: true,
    },
  })
}

export function requestLogging(logger: Logger): HttpLogger {
  return pinoHttp({
    logger,
    genReqId: (_request, response) => {
      const id = randomUUID()
      response.setHeader('X-Request-Id', id)
      return id
    },
    serializers: {
      req: (req) => ({ id: req.id, method: req.method }),
      res: (res) => ({ statusCode: res.statusCode }),
      err: () => ({ message: 'Request failed' }),
    },
  })
}
