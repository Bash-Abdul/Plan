import { Injectable } from '@nestjs/common'
import { Database } from '../database/database.service.js'

export interface NotebookSummary {
  id: string
  title: string
}

export interface PageRecord extends NotebookSummary {
  document: string
  revision: number
  updatedAt: Date
  reviewDate: string | null
  reviewedAt: Date | null
}

export type NoteReview = Pick<PageRecord, 'id' | 'title' | 'reviewDate' | 'reviewedAt'> & {
  notebookId: string
}
const reviewFields = {
  id: true,
  notebookId: true,
  title: true,
  reviewDate: true,
  reviewedAt: true,
} as const

const titleFields = { id: true, title: true } as const
const details = {
  ...titleFields,
  document: true,
  revision: true,
  updatedAt: true,
  reviewDate: true,
  reviewedAt: true,
} as const

@Injectable()
export class NotebookRepository {
  constructor(private readonly db: Database) {}

  atomically<T>(operation: () => Promise<T>): Promise<T> {
    return this.db.transaction(operation)
  }

  notebooks(userId: string): Promise<NotebookSummary[]> {
    return this.db.persistence.notebook.findMany({
      where: { userId },
      take: 100,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: titleFields,
    })
  }

  async lockAccount(userId: string): Promise<void> {
    await this.db.persistence.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`
  }

  async lockNotebook(userId: string, id: string): Promise<boolean> {
    return (
      (
        await this.db.persistence.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Notebook" WHERE id = ${id}::uuid AND "userId" = ${userId} FOR UPDATE
    `
      ).length > 0
    )
  }

  book(userId: string, id: string): Promise<NotebookSummary | null> {
    return this.db.persistence.notebook.findUnique({ where: { userId, id }, select: titleFields })
  }

  add(userId: string, title: string): Promise<NotebookSummary> {
    return this.db.persistence.notebook.create({ data: { userId, title }, select: titleFields })
  }

  async rename(userId: string, id: string, title: string): Promise<boolean> {
    return (
      (await this.db.persistence.notebook.updateMany({ where: { userId, id }, data: { title } }))
        .count > 0
    )
  }

  async remove(userId: string, id: string): Promise<boolean> {
    return (await this.db.persistence.notebook.deleteMany({ where: { userId, id } })).count > 0
  }

  pages(userId: string, notebookId: string, query: string): Promise<NotebookSummary[]> {
    const contains = { contains: query, mode: 'insensitive' as const }
    return this.db.persistence.notebookPage.findMany({
      where: {
        notebookId,
        notebook: { userId },
        OR: query ? [{ title: contains }, { searchText: contains }] : undefined,
      },
      select: titleFields,
      take: 100,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    })
  }

  page(userId: string, notebookId: string, id: string): Promise<PageRecord | null> {
    return this.db.persistence.notebookPage.findUnique({
      where: { id, notebookId, notebook: { userId } },
      select: details,
    })
  }

  addPage(notebookId: string, title: string, document: string): Promise<PageRecord> {
    return this.db.persistence.notebookPage.create({
      data: { notebookId, title, document, searchText: '' },
      select: details,
    })
  }

  async savePage(
    userId: string,
    notebookId: string,
    id: string,
    revision: number,
    data: { title: string; document: string; searchText: string },
  ): Promise<boolean> {
    return (
      (
        await this.db.persistence.notebookPage.updateMany({
          where: { id, notebookId, notebook: { userId }, revision },
          data: { ...data, revision: { increment: 1 } },
        })
      ).count > 0
    )
  }

  reviews(userId: string, from: string, to: string): Promise<NoteReview[]> {
    return this.db.persistence.notebookPage.findMany({
      where: { notebook: { userId }, reviewDate: { gte: from, lt: to } },
      select: reviewFields,
      orderBy: [{ reviewDate: 'asc' }, { id: 'asc' }],
      take: 201,
    })
  }

  async saveReview(
    userId: string,
    notebookId: string,
    id: string,
    reviewDate: string | null,
    reviewedAt: Date | null,
  ): Promise<void> {
    await this.db.persistence.notebookPage.update({
      where: { id, notebookId, notebook: { userId } },
      data: { reviewDate, reviewedAt },
    })
  }

  async deletePage(userId: string, notebookId: string, id: string): Promise<boolean> {
    return (
      (
        await this.db.persistence.notebookPage.deleteMany({
          where: { id, notebookId, notebook: { userId } },
        })
      ).count > 0
    )
  }
}
