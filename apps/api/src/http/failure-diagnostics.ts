import { Prisma } from '../generated/prisma/client.js'

export function failureDiagnostics(error: unknown): Record<string, string> {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    const code = /^P\d{4}$/.test(error.code) ? error.code : 'unknown'
    return { errorType: 'PrismaClientKnownRequestError', code }
  }
  if (error instanceof Prisma.PrismaClientInitializationError)
    return { errorType: 'PrismaClientInitializationError' }
  if (error instanceof SyntaxError) return { errorType: 'SyntaxError' }
  if (error instanceof TypeError) return { errorType: 'TypeError' }
  return { errorType: error instanceof Error ? 'Error' : 'Unknown' }
}
