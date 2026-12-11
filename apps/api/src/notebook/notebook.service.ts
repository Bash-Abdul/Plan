import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { requiredText } from '../planner/dates.js'
import { EMPTY_NOTE, parseNotebookDocument } from './notebook-document.js'
import type { DocumentNode } from './notebook-document.js'
import type { UpdatePage } from './notebook.dto.js'
import { NotebookRepository } from './notebook.repository.js'
import type { NotebookSummary, PageRecord } from './notebook.repository.js'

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

  async removePage(userId: string, bookId: string, id: string): Promise<void> {
    if (!(await this.repository.deletePage(userId, bookId, id)))
      throw new NotFoundException('Notebook page not found')
  }
}
