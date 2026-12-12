import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common'
import { requireDate, requireRange, requiredText } from '../planner/dates.js'
import { EMPTY_NOTE, parseNotebookDocument } from './notebook-document.js'
import type { DocumentNode } from './notebook-document.js'
import type { UpdatePage, UpdateReview } from './notebook.dto.js'
import { NotebookRepository } from './notebook.repository.js'
import type { NotebookSummary, NoteReview, PageRecord } from './notebook.repository.js'

type NotePage = Omit<PageRecord, 'document'> & { document: DocumentNode }
function view(page: PageRecord): NotePage {
  const stored: unknown = JSON.parse(page.document)
  return { ...page, document: parseNotebookDocument(stored).document }
}

@Injectable()
export class NotebookService {
  constructor(private readonly repository: NotebookRepository) {}

  list(userId: string): Promise<NotebookSummary[]> {
    return this.repository.notebooks(userId)
  }

  add(userId: string, title: string): Promise<NotebookSummary> {
    return this.repository.atomically(async () => {
      await this.repository.lockAccount(userId)
      if ((await this.repository.notebooks(userId)).length >= 100)
        throw new ConflictException('Notebook limit reached')
      return this.repository.add(userId, requiredText(title))
    })
  }

  async rename(userId: string, id: string, title: string): Promise<void> {
    if (!(await this.repository.rename(userId, id, requiredText(title))))
      throw new NotFoundException('Notebook not found')
  }

  async remove(userId: string, id: string): Promise<void> {
    if (!(await this.repository.remove(userId, id)))
      throw new NotFoundException('Notebook not found')
  }

  async pages(userId: string, bookId: string, query = ''): Promise<NotebookSummary[]> {
    if (!(await this.repository.book(userId, bookId)))
      throw new NotFoundException('Notebook not found')
    return this.repository.pages(userId, bookId, query.trim())
  }

  createPage(userId: string, bookId: string, title: string): Promise<NotePage> {
    return this.repository.atomically(async () => {
      if (!(await this.repository.lockNotebook(userId, bookId)))
        throw new NotFoundException('Notebook not found')
      if ((await this.repository.pages(userId, bookId, '')).length >= 100)
        throw new ConflictException('Page limit reached')
      return view(
        await this.repository.addPage(bookId, requiredText(title), JSON.stringify(EMPTY_NOTE)),
      )
    })
  }

  async page(userId: string, bookId: string, id: string): Promise<NotePage> {
    const page = await this.repository.page(userId, bookId, id)
    if (!page) throw new NotFoundException('Notebook page not found')
    return view(page)
  }

  savePage(userId: string, bookId: string, id: string, input: UpdatePage): Promise<NotePage> {
    const title = requiredText(input.title)
    const parsed = parseNotebookDocument(input.document)
    return this.repository.atomically(async () => {
      const saved = await this.repository.savePage(userId, bookId, id, input.revision, {
        title,
        document: JSON.stringify(parsed.document),
        searchText: parsed.text,
      })
      const page = await this.page(userId, bookId, id)
      if (!saved) throw new ConflictException('This page has a newer saved version')
      return page
    })
  }

  async reviews(
    userId: string,
    from: string,
    to: string,
  ): Promise<{ items: NoteReview[]; truncated: boolean }> {
    requireRange(from, to)
    const reviews = await this.repository.reviews(userId, from, to)
    return { items: reviews.slice(0, 200), truncated: reviews.length > 200 }
  }

  updateReview(userId: string, book: string, id: string, input: UpdateReview): Promise<void> {
    return this.repository.atomically(async () => {
      if (!(await this.repository.lockNotebook(userId, book)))
        throw new NotFoundException('Notebook not found')
      const page = await this.repository.page(userId, book, id)
      if (!page) throw new NotFoundException('Notebook page not found')
      const date =
        input.date === undefined
          ? page.reviewDate
          : input.date === null
            ? null
            : requireDate(input.date)
      if (input.completed && !date)
        throw new BadRequestException('Schedule a review before completing it')
      const completed = input.completed
        ? page.reviewedAt && date === page.reviewDate
          ? page.reviewedAt
          : new Date()
        : input.completed === false || date !== page.reviewDate
          ? null
          : page.reviewedAt
      await this.repository.saveReview(userId, book, id, date, completed)
    })
  }

  async removePage(userId: string, bookId: string, id: string): Promise<void> {
    if (!(await this.repository.deletePage(userId, bookId, id)))
      throw new NotFoundException('Notebook page not found')
  }
}
