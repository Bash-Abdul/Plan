import { isUUID } from 'class-validator'

export const JOBS = [
  'reminder-sweep',
  'reminder-delivery',
  'email-delivery',
  'assistance-sweep',
  'assistance-evaluate',
  'assistance-email',
  'assistance-push',
] as const
export type JobName = (typeof JOBS)[number]

export interface JobPayloads {
  'reminder-sweep': Record<string, never>
  'reminder-delivery': { id: string }
  'email-delivery': { id: string }
  'assistance-sweep': Record<string, never>
  'assistance-evaluate': { userId: string }
  'assistance-email': { id: string }
  'assistance-push': { id: string }
}

export function validJobPayload<N extends JobName>(
  name: N,
  input: unknown,
): input is JobPayloads[N] {
  if (!input || typeof input !== 'object') return false
  if (name === 'reminder-sweep' || name === 'assistance-sweep')
    return Object.keys(input).length === 0
  if (name === 'assistance-evaluate')
    return (
      Object.keys(input).length === 1 &&
      'userId' in input &&
      typeof input.userId === 'string' &&
      /^[A-Za-z0-9_-]{1,128}$/.test(input.userId)
    )
  return (
    Object.keys(input).length === 1 &&
    'id' in input &&
    typeof input.id === 'string' &&
    isUUID(input.id)
  )
}
