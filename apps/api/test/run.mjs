import { run } from 'jest'

process.env.NODE_ENV = 'test'
await run(['--runInBand', ...process.argv.slice(2)])
