import { useMutation, useQueryClient } from '@tanstack/react-query'
import { EditorContent, useEditor } from '@tiptap/react'
import type { JSONContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import { Bold, Ellipsis, Italic, List, ListOrdered, Redo2, Underline, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useBlocker } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { api, ApiError } from '../../shared/api/client'
import { Card } from '../../shared/ui/planner-ui'
import { useWorkspace } from '../workspace/workspace-context'
import type { NotePage } from './notebook-api'

interface Draft {
  title: string
  document: JSONContent
}

const extension = StarterKit.configure({
  heading: { levels: [1, 2] },
  blockquote: false,
  code: false,
  codeBlock: false,
  horizontalRule: false,
  link: false,
  strike: false,
})

export function NoteEditor({
  page,
  path,
  onDirty,
  onDelete,
}: {
  page: NotePage
  path: string
  onDirty: (dirty: boolean) => void
  onDelete: () => void
}) {
  const [saved, setSaved] = useState<Draft>(() => ({ title: page.title, document: page.document }))
  const [draft, setDraft] = useState<Draft>(saved)
  const [revision, setRevision] = useState(page.revision)
  const [reloadError, setReloadError] = useState<unknown>()
  const [reloading, setReloading] = useState(false)
  const { account } = useWorkspace()
  const client = useQueryClient()
  const key = ['account', account.id, 'notebook']
  const { mutate, isPending, isError, error, reset } = useMutation({
    mutationKey: key,
    mutationFn: (next: { draft: Draft; revision: number }) =>
      api<NotePage>(path, {
        method: 'PUT',
        accountId: account.id,
        body: { ...next.draft, revision: next.revision },
      }),
    onSuccess: (updated, variables) => {
      setSaved(variables.draft)
      setRevision(updated.revision)
      void client.invalidateQueries({ queryKey: key })
    },
  })
  const editor = useEditor({
    extensions: [extension],
    content: page.document,
    editorProps: {
      attributes: { 'aria-label': 'Page content', role: 'textbox', 'aria-multiline': 'true' },
    },
    onUpdate: ({ editor: active }) =>
      setDraft((previous) => ({ ...previous, document: active.getJSON() })),
  })
  const dirty = draft !== saved
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  )

  useEffect(() => {
    onDirty(dirty)
    return () => onDirty(false)
  }, [dirty, onDirty])

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  useEffect(() => {
    if (!dirty || isPending || isError || !draft.title.trim()) return
    const timer = window.setTimeout(() => mutate({ draft, revision }), 500)
    return () => window.clearTimeout(timer)
  }, [dirty, draft, isError, isPending, mutate, revision])

  async function reload(): Promise<void> {
    if (!editor || reloading || !window.confirm('Discard this draft and load the saved page?'))
      return
    setReloadError(undefined)
    setReloading(true)
    editor.setEditable(false, false)
    try {
      const current = await api<NotePage>(path, { accountId: account.id })
      const restored = { title: current.title, document: current.document }
      editor.commands.setContent(current.document, { emitUpdate: false })
      setDraft(restored)
      setSaved(restored)
      setRevision(current.revision)
      reset()
    } catch (failure) {
      setReloadError(failure)
    } finally {
      editor.setEditable(true, false)
      setReloading(false)
    }
  }

  const conflict = error instanceof ApiError && error.status === 409
  return (
    <Card className="paper">
      {editor && (
        <fieldset className="editor-tools" disabled={reloading}>
          <button
            type="button"
            className="pill"
            aria-label="Heading 1"
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          >
            H1
          </button>
          <button
            type="button"
            className="pill"
            aria-label="Heading 2"
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            H2
          </button>
          <button
            type="button"
            className="pill"
            aria-label="Paragraph"
            onClick={() => editor.chain().focus().setParagraph().run()}
          >
            ¶
          </button>
          {(
            [
              ['Bold', Bold, () => editor.chain().focus().toggleBold().run()],
              ['Italic', Italic, () => editor.chain().focus().toggleItalic().run()],
              ['Underline', Underline, () => editor.chain().focus().toggleUnderline().run()],
              ['Bulleted list', List, () => editor.chain().focus().toggleBulletList().run()],
              [
                'Numbered list',
                ListOrdered,
                () => editor.chain().focus().toggleOrderedList().run(),
              ],
              ['Undo', Undo2, () => editor.chain().focus().undo().run()],
              ['Redo', Redo2, () => editor.chain().focus().redo().run()],
            ] as const
          ).map(([name, Icon, action]) => (
            <button
              key={name}
              type="button"
              className="round"
              title={name}
              aria-label={name}
              onClick={action}
            >
              <Icon size={16} aria-hidden="true" />
            </button>
          ))}
        </fieldset>
      )}
      <div className="paper-title">
        <input
          aria-label="Page title"
          maxLength={120}
          disabled={reloading}
          value={draft.title}
          onChange={(event) => {
            const title = event.target.value
            setDraft((previous) => ({ ...previous, title }))
          }}
        />
        <details className="planner-filter-menu">
          <summary
            className="round planner-quiet-icon"
            aria-label="Page options"
            title="Page options"
          >
            <Ellipsis size={18} aria-hidden="true" />
          </summary>
          <div className="planner-filter-options">
            <button
              type="button"
              className="pill danger"
              disabled={isPending || reloading}
              onClick={(event) => {
                const menu = event.currentTarget.closest('details')
                if (menu) menu.open = false
                onDelete()
              }}
            >
              Delete page
            </button>
          </div>
        </details>
      </div>
      <EditorContent editor={editor} className="writing note-content" />
      <p className="meta" role="status">
        {isPending
          ? 'Saving…'
          : isError
            ? 'Draft kept in this tab.'
            : !draft.title.trim()
              ? 'Enter a title to save.'
              : dirty
                ? 'Unsaved changes'
                : 'Saved'}
      </p>
      {error && (
        <div className="stack">
          <ErrorNotice
            error={error}
            message={
              conflict
                ? 'This page has a newer saved version. Your draft is still here.'
                : undefined
            }
          />
          {conflict ? (
            <button
              type="button"
              className="pill"
              disabled={reloading}
              onClick={() => void reload()}
            >
              Load saved version
            </button>
          ) : (
            <button
              type="button"
              className="pill"
              disabled={!draft.title.trim()}
              onClick={() => mutate({ draft, revision })}
            >
              Retry save
            </button>
          )}
        </div>
      )}
      {reloadError !== undefined && <ErrorNotice error={reloadError} />}
      {blocker.state === 'blocked' && (
        <div className="feedback" role="alert">
          <p>Your draft has unsaved changes.</p>
          <button type="button" className="pill" onClick={blocker.reset}>
            Keep editing
          </button>
          <button type="button" className="pill danger" onClick={blocker.proceed}>
            Leave without saving
          </button>
        </div>
      )}
    </Card>
  )
}
