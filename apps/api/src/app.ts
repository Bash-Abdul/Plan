import 'reflect-metadata'
import { ValidationPipe } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { ExpressAdapter } from '@nestjs/platform-express'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import express from 'express'
import type { NextFunction, Request, Response } from 'express'
import helmet from 'helmet'
import type { Logger } from 'pino'
import { AppModule } from './app.module.js'
import { AUTH } from './auth/auth.factory.js'
import type { Auth } from './auth/auth.factory.js'
import { mountAuthRoutes } from './auth/auth-http.js'
import { ENV } from './config/environment.js'
import type { Environment } from './config/environment.js'
import { ApiExceptionFilter, sendApiError } from './http/api-exception.filter.js'
import { API_PREFIX } from './http/api-paths.js'
import { API_LOGGER, requestLogging } from './http/request-logging.js'

export async function createApp(): Promise<NestExpressApplication> {
  const server = express()
  const app = await NestFactory.create<NestExpressApplication>(
    AppModule,
    new ExpressAdapter(server),
    {
      bodyParser: false,
      logger: false,
      abortOnError: false,
    },
  )
  const env = app.get<Environment>(ENV)
  server.set('trust proxy', false)
  app.use(requestLogging(app.get<Logger>(API_LOGGER)))
  app.use(helmet())
  app.use('/' + API_PREFIX, (_request: Request, response: Response, next: NextFunction): void => {
    response.setHeader('Cache-Control', 'no-store')
    next()
  })
  app.enableCors({
    origin: [...env.trustedOrigins],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Dayfold-Account'],
    exposedHeaders: ['X-Request-Id', 'Set-Auth-Token', 'Retry-After'],
  })
  app.setGlobalPrefix(API_PREFIX)
  mountAuthRoutes(server, app.get<Auth>(AUTH), env)
  app.use(
    '/' + API_PREFIX + '/webhooks/resend',
    express.raw({
      type: 'application/json',
      limit: env.bodyLimitBytes,
      inflate: false,
    }),
  )
  app.use(
    '/' + API_PREFIX + '/email/unsubscribe',
    express.urlencoded({
      extended: false,
      limit: 1024,
      parameterLimit: 1,
      inflate: false,
    }),
  )
  app.use(express.json({ limit: env.bodyLimitBytes }))
  // Handle errors from the Express transport before Nest maps parser errors.
  app.use((error: unknown, request: Request, response: Response, _next: NextFunction): void => {
    sendApiError(error, request, response)
  })
  app.useGlobalFilters(new ApiExceptionFilter())
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
      validationError: { target: false, value: false },
    }),
  )
  if (env.mode === 'development') {
    const options = new DocumentBuilder()
      .setTitle('Dayfold API')
      .setDescription('See docs/STAGE-2.md for Better Auth endpoints and the session flow.')
      .setVersion('1')
      .addBearerAuth()
      .addCookieAuth('better-auth.session_token')
      .build()
    SwaggerModule.setup(`${API_PREFIX}/docs`, app, () => SwaggerModule.createDocument(app, options))
  }
  return app
}
