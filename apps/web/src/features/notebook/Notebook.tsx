import { Pencil, Search, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { FormEvent } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { usePlannerQuery, usePlannerWrite } from '../../shared/api/planner-queries'
import { Add, Card, Empty, Modal } from '../../shared/ui/planner-ui'
import { NoteEditor } from './note-editor'
import type { NotebookSummary, NotePage } from './notebook-api'

type Dialog = { label: string; path: string; title?: string; action: 'POST' | 'PUT' | 'DELETE' }

export function Notebook() {
  const [params] = useSearchParams()
  const [activeBook, selectBook] = useState<string | undefined>(
    () => params.get('book') ?? undefined,
  )
  const [activePage, selectPage] = useState<string | undefined>(
    () => params.get('page') ?? undefined,
  )
  const searchInput = useRef<HTMLInputElement>(null)
  const [search, setSearch] = useState('')
  const [dirty, setDirty] = useState(false)
  const [dialog, setDialog] = useState<Dialog>()
  const books = usePlannerQuery<NotebookSummary[]>('notebook', '/notebooks')
  const book = books.data?.find(({ id }) => activeBook === id) ?? books.data?.[0]
  const shelves = '/notebooks/' + book?.id
  const pages = usePlannerQuery<NotebookSummary[]>(
    'notebook',
    shelves + '/pages?' + new URLSearchParams(search ? { q: search } : {}),
    Boolean(book),
  )
  const pageId = activePage ?? pages.data?.[0]?.id
  const path = shelves + '/pages/' + pageId
  const page = usePlannerQuery<NotePage>('notebook', path, Boolean(book && pageId))

  const pageData = page.data
  const review = usePlannerWrite('notebook')

  function leave(): boolean {
    return !dirty || window.confirm('Leave this page and discard unsaved changes?')
  }

  function select(id: string): void {
    if (id === book?.id || !leave()) return
    selectBook(id)
    selectPage(undefined)
    setSearch('')
  }

  return (
    <>
      <div className="pagehead">
        <h1>Notebook</h1>
        <button
          type="button"
          className="pill primary"
          onClick={() => setDialog({ path: '/notebooks', label: 'New notebook', action: 'POST' })}
        >
          + New notebook
        </button>
      </div>
      {books.isPending ? (
        <Loading label="Loading notebooks…" />
      ) : !books.data ? (
        <RequestFailure error={books.error} retry={() => void books.refetch()} />
      ) : (
        <div className="split reverse notebook">
          <div className="stack">
            <Card title="Notebooks" className="planner-surface">
              {!books.data.length && <Empty>No notebooks yet.</Empty>}
              {books.data.map((item) => (
                <div className="select-row" key={item.id}>
                  <button
                    type="button"
                    className={'pill ' + (book?.id === item.id ? 'active' : '')}
                    onClick={() => select(item.id)}
                  >
                    {item.title}
                  </button>
                  <button
                    type="button"
                    className="edit"
                    aria-label={'Edit notebook ' + item.title}
                    onClick={() =>
                      setDialog({
                        path: '/notebooks/' + item.id,
                        label: 'Edit notebook',
                        title: item.title,
                        action: 'PUT',
                      })
                    }
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </Card>
            {book && (
              <Card
                title="Pages"
                className="planner-surface"
                action={
                  <Add
                    label="Add page"
                    onClick={() =>
                      setDialog({ path: shelves + '/pages', label: 'New page', action: 'POST' })
                    }
                  />
                }
              >
                <div className="notebook-search">
                  <Search size={17} aria-hidden="true" />
                  <input
                    ref={searchInput}
                    type="search"
                    aria-label="Search pages"
                    placeholder="Search pages"
                    maxLength={80}
                    value={search}
                    onChange={(event) => {
                      if (!activePage && pageId) selectPage(pageId)
                      setSearch(event.target.value)
                    }}
                  />
                  {search && (
                    <button
                      className="round"
                      type="button"
                      aria-label="Clear page search"
                      onClick={() => {
                        setSearch('')
                        searchInput.current?.focus()
                      }}
                    >
                      <X size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
                {pages.isPending ? (
                  <Loading label="Finding pages…" />
                ) : !pages.data ? (
                  <RequestFailure error={pages.error} retry={() => void pages.refetch()} />
                ) : !pages.data.length ? (
                  <Empty>{search ? 'No matching pages.' : 'No pages yet.'}</Empty>
                ) : (
                  pages.data.map((summary) => (
                    <button
                      type="button"
                      className={'page-link ' + (summary.id === pageId ? 'active' : '')}
                      key={summary.id}
                      onClick={() => {
                        if (summary.id !== pageId && leave()) selectPage(summary.id)
                      }}
                    >
                      {summary.title}
                    </button>
                  ))
                )}
              </Card>
            )}
          </div>
          {book && pageId ? (
            page.isPending ? (
              <Loading label="Opening page…" />
            ) : pageData ? (
              <div className="stack">
                <NoteEditor
                  key={pageId}
                  page={pageData}
                  path={path}
                  onDirty={setDirty}
                  onDelete={() =>
                    setDialog({
                      path,
                      label: 'Delete page',
                      title: pageData.title,
                      action: 'DELETE',
                    })
                  }
                />
                <Card title="Review this page" className="planner-surface">
                  <form
                    className="form"
                    key={path + ':' + (pageData.reviewDate ?? '')}
                    onSubmit={(event) => {
                      event.preventDefault()
                      const value = new FormData(event.currentTarget).get('reviewDate')
                      review.mutate({
                        path: path + '/review',
                        method: 'PATCH',
                        body: { date: typeof value === 'string' && value ? value : null },
                      })
                    }}
                  >
                    <label>
                      Review date (optional)
                      <input
                        name="reviewDate"
                        type="date"
                        defaultValue={pageData.reviewDate ?? ''}
                      />
                    </label>
                    <div className="form-actions">
                      {pageData.reviewDate && (
                        <button
                          type="button"
                          className="pill"
                          disabled={review.isPending}
                          onClick={() =>
                            review.mutate({
                              path: path + '/review',
                              method: 'PATCH',
                              body: { completed: !pageData.reviewedAt },
                            })
                          }
                        >
                          {pageData.reviewedAt ? 'Reopen review' : 'Mark reviewed'}
                        </button>
                      )}
                      <button className="pill" disabled={review.isPending}>
                        Save review date
                      </button>
                    </div>
                    {review.error && <ErrorNotice error={review.error} />}
                  </form>
                </Card>
              </div>
            ) : (
              <RequestFailure error={page.error} retry={() => void page.refetch()} />
            )
          ) : (
            <Card>
              <Empty>Choose or create a page to start writing.</Empty>
            </Card>
          )}
        </div>
      )}
      {dialog && (
        <NotebookDialog
          dialog={dialog}
          close={(deleted) => {
            setDialog(undefined)
            if (deleted) {
              selectPage(undefined)
              setDirty(false)
            }
          }}
        />
      )}
    </>
  )
}

function NotebookDialog({ dialog, close }: { dialog: Dialog; close: (deleted?: boolean) => void }) {
  const save = usePlannerWrite('notebook')
  const [remove, setRemove] = useState(dialog.action === 'DELETE')

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (save.isPending) return
    const title = String(new FormData(event.currentTarget).get('title') ?? '')
    save.mutate(
      {
        path: dialog.path,
        method: remove ? 'DELETE' : dialog.action,
        ...(remove ? {} : { body: { title } }),
      },
      { onSuccess: () => close(remove) },
    )
  }

  return (
    <Modal
      title={remove && dialog.action === 'PUT' ? 'Delete notebook' : dialog.label}
      onClose={() => close()}
    >
      <form className="form" onSubmit={submit}>
        <fieldset className="form" disabled={save.isPending}>
          {remove ? (
            <p>
              Delete {dialog.title}? {dialog.action === 'PUT' && 'Its pages will also be deleted.'}
            </p>
          ) : (
            <label>
              Name
              <input name="title" autoFocus required maxLength={120} defaultValue={dialog.title} />
            </label>
          )}
          <div className="form-actions">
            {!remove && dialog.action === 'PUT' && (
              <button type="button" className="pill danger" onClick={() => setRemove(true)}>
                Delete notebook
              </button>
            )}
            <button className={'pill ' + (remove ? 'danger' : 'primary')}>
              {remove ? 'Confirm deletion' : 'Save'}
            </button>
          </div>
        </fieldset>
        {save.error && <ErrorNotice error={save.error} />}
      </form>
    </Modal>
  )
}
