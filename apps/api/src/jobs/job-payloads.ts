import { isUUID } from 'class-validator'

export const JOBS = ['reminder-sweep', 'reminder-delivery', 'email-delivery'] as const
export type JobName = (typeof JOBS)[number]

export interface JobPayloads {
  'reminder-sweep': Record<string, never>
  'reminder-delivery': { id: string }
  'email-delivery': { id: string }
}

export function validJobPayload<N extends JobName>(
  name: N,
  input: unknown,
): input is JobPayloads[N] {
  if (!input || typeof input !== 'object') return false
  if (name === 'reminder-sweep') return Object.keys(input).length === 0
  return (
    Object.keys(input).length === 1 &&
    'id' in input &&
    typeof input.id === 'string' &&
    isUUID(input.id)
  )
}
