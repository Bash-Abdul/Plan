import type { JSONContent } from '@tiptap/react'

export interface NotebookSummary {
  id: string
  title: string
}

export interface NotePage extends NotebookSummary {
  revision: number
  document: JSONContent
  updatedAt: string
  reviewDate: string | null
  reviewedAt: string | null
}
