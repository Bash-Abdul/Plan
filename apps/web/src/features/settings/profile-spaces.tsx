import { ArrowDown, ArrowUp, Box, RotateCcw } from 'lucide-react'
import type { ReactElement } from 'react'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { spaceIds, spaces, useLifeSpaces } from '../life/life-spaces'
import type { SpaceId } from '../life/life-spaces'
import { SettingsCard, SettingsGlyph } from './settings-card'
import type { SettingsTone } from './settings-card'

const spaceTones: Record<SpaceId, SettingsTone> = {
  wellbeing: 'olive',
  home: 'sand',
  finances: 'slate',
}

export function ProfileSpaces(): ReactElement {
  const { query, save } = useLifeSpaces()
  const visible = query.data?.visible ?? []
  const order = [...visible, ...spaceIds.filter((id) => !visible.includes(id))]
  const changed =
    visible.length !== spaceIds.length || visible.some((id, index) => id !== spaceIds[index])

  function move(id: SpaceId, direction: -1 | 1): void {
    const index = visible.indexOf(id)
    const target = index + direction
    if (save.isPending || index < 0 || target < 0 || target >= visible.length) return
    const next = [...visible]
    ;[next[index], next[target]] = [next[target], next[index]]
    save.mutate(next)
  }

  return (
    <SettingsCard
      title="My Life spaces"
      description="Show, hide or reorder your dashboard spaces."
      icon={Box}
      headingId="spaces"
    >
      {query.isPending ? (
        <Loading label="Loading your spaces…" />
      ) : !query.data ? (
        <RequestFailure error={query.error} retry={() => void query.refetch()} />
      ) : (
        <>
          <fieldset disabled={save.isPending} className="profile-space-list">
            <legend className="visually-hidden">Visible spaces</legend>
            {order.map((id) => {
              const { name, caption, Icon } = spaces[id]
              const index = visible.indexOf(id)
              const shown = index >= 0
              return (
                <div className="profile-space" data-tone={spaceTones[id]} key={id}>
                  <label className="settings-switch-row">
                    <SettingsGlyph icon={Icon} tone={spaceTones[id]} />
                    <span className="settings-row-text">
                      <strong id={'profile-space-' + id}>{name}</strong>
                      <small>{caption}</small>
                    </span>
                    <input
                      type="checkbox"
                      role="switch"
                      className="settings-switch"
                      aria-labelledby={'profile-space-' + id}
                      checked={save.isPending ? (save.variables?.includes(id) ?? shown) : shown}
                      onChange={() =>
                        save.mutate(
                          shown ? visible.filter((space) => space !== id) : [...visible, id],
                        )
                      }
                    />
                  </label>
                  <div className="settings-order" aria-label={'Reorder ' + name} role="group">
                    <button
                      type="button"
                      aria-label={'Move ' + name + ' up'}
                      disabled={!shown || index === 0}
                      onClick={() => move(id, -1)}
                    >
                      <ArrowUp size={16} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label={'Move ' + name + ' down'}
                      disabled={!shown || index === visible.length - 1}
                      onClick={() => move(id, 1)}
                    >
                      <ArrowDown size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )
            })}
          </fieldset>
          <div className="profile-space-footer">
            <p>Hiding a space keeps its data and reminders.</p>
            {changed && (
              <button
                type="button"
                className="pill"
                disabled={save.isPending}
                onClick={() => save.mutate([...spaceIds])}
              >
                <RotateCcw size={15} aria-hidden="true" /> Reset spaces
              </button>
            )}
          </div>
        </>
      )}
      {save.error && <ErrorNotice error={save.error} />}
    </SettingsCard>
  )
}
