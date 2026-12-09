import type { Request } from 'express'

export interface Identity {
  id: string
  name: string
  email: string
  emailVerified: boolean
}

export type AuthenticatedRequest = Request & { identity?: Identity }
