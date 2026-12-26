import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent, ReactElement } from 'react'
import { ErrorNotice } from '../../app/feedback'
import { apiVoid } from '../../shared/api/client'
import { sessionKey } from '../../shared/api/query-client'
import { Modal } from '../../shared/ui/planner-ui'
import type { Account } from '../auth/session'

export function EditProfileName({
  account,
  onClose,
  onSave,
}: {
  account: Account
  onClose: () => void
  onSave: () => void
}): ReactElement {
  const [name, setName] = useState(account.name)
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: (value: string) =>
      apiVoid('/auth/update-user', {
        method: 'POST',
        accountId: account.id,
        body: { name: value },
      }),
    onSuccess: async (_, value) => {
      await client.cancelQueries({ queryKey: sessionKey, exact: true })
      const current = client.getQueryData<Account | null>(sessionKey)
      if (current?.id !== account.id) return
      client.setQueryData<Account>(sessionKey, { ...current, name: value })
      void client.invalidateQueries({ queryKey: sessionKey, exact: true })
      onSave()
    },
  })
  const nextName = name.trim()

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    if (!save.isPending && nextName && nextName !== account.name) save.mutate(nextName)
  }

  return (
    <Modal title="Edit profile name" onClose={onClose} className="quick-editor">
      <form className="form" onSubmit={submit}>
        <label>
          Display name
          <input
            autoComplete="name"
            autoFocus
            maxLength={100}
            onChange={(event) => setName(event.target.value)}
            required
            value={name}
            disabled={save.isPending}
          />
        </label>
        {save.error && <ErrorNotice error={save.error} />}
        <div className="form-actions">
          <button type="button" className="pill" onClick={onClose} disabled={save.isPending}>
            Cancel
          </button>
          <button
            type="submit"
            className="pill primary"
            disabled={save.isPending || !nextName || nextName === account.name}
          >
            {save.isPending ? 'Saving…' : 'Save name'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
