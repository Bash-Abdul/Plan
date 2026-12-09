import { Global, Module } from '@nestjs/common'
import { ENV, loadEnvironment } from './environment.js'
import type { Environment } from './environment.js'

@Global()
@Module({
  providers: [{ provide: ENV, useFactory: (): Environment => loadEnvironment(process.env) }],
  exports: [ENV],
})
export class EnvironmentModule {}
