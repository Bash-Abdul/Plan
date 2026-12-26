import { Download, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { ErrorNotice } from '../../app/feedback'
import { api, ApiError, apiVoid } from '../../shared/api/client'
import { sessionKey } from '../../shared/api/query-client'
import { Modal } from '../../shared/ui/planner-ui'
import { discardOtherAccounts } from '../auth/session'
import { removeBrowserPush } from '../notifications/push/browser-push'

export function AccountData({ accountId }: { accountId: string }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [deleting, setDeleting] = useState(false)
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null)
  const [error, setError] = useState<unknown>(null)

  async function download(): Promise<void> {
    setBusy('export')
    setError(null)
    try {
      const data = await api<unknown>('/users/me/export', { accountId })
      if (client.getQueryData<{ id: string } | null>(sessionKey)?.id !== accountId) return
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
      )
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'dayfold-account.json'
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(null)
    }
  }

  async function remove(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const body = Object.fromEntries(new FormData(form))
    form.reset()
    setBusy('delete')
    setError(null)
    try {
      await apiVoid('/users/me/account', { accountId, method: 'DELETE', body })
      await removeBrowserPush().catch(() => undefined)
      await client.cancelQueries({ queryKey: sessionKey, exact: true })
      discardOtherAccounts(client, undefined)
      client.setQueryData(sessionKey, null)
      await navigate('/login', { replace: true })
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="stack">
      <div className="profile-action-tiles">
        <button
          className="pill"
          type="button"
          disabled={Boolean(busy)}
          onClick={() => void download()}
        >
          <Download size={15} aria-hidden="true" />{' '}
          {busy === 'export' ? 'Preparing download…' : 'Download my data'}
        </button>
        <button
          className="pill danger"
          type="button"
          disabled={Boolean(busy)}
          onClick={() => {
            setError(null)
            setDeleting(true)
          }}
        >
          <Trash2 size={15} aria-hidden="true" /> Delete account
        </button>
      </div>
      {!deleting && error instanceof ApiError && error.status === 413 ? (
        <p role="alert">This account is too large for a single download.</p>
      ) : (
        !deleting && error !== null && <ErrorNotice error={error} />
      )}
      {deleting && (
        <Modal
          title="Delete your Dayfold account"
          onClose={() => {
            setError(null)
            setDeleting(false)
          }}
        >
          <form className="form" onSubmit={(event) => void remove(event)}>
            <p>
              Your account and planner history will be permanently deleted. Download a copy first if
              you want to keep it.
            </p>
            <label>
              Password{' '}
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                required
                maxLength={128}
              />
            </label>
            <label>
              Type DELETE to confirm{' '}
              <input name="confirmation" pattern="DELETE" required autoComplete="off" />
            </label>
            {error instanceof ApiError && error.status === 403 ? (
              <p role="alert">Dayfold could not verify your password.</p>
            ) : (
              error !== null && <ErrorNotice error={error} />
            )}
            <button className="pill danger" type="submit" disabled={Boolean(busy)}>
              {busy === 'delete' ? 'Deleting…' : 'Permanently delete my account'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  )
}
