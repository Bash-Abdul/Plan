import type { LucideIcon } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'

export type SettingsTone = 'olive' | 'sand' | 'slate' | 'rose'

export function SettingsGlyph({
  icon: Icon,
  tone = 'olive',
}: {
  icon: LucideIcon
  tone?: SettingsTone
}): ReactElement {
  return (
    <span className="settings-glyph" data-tone={tone}>
      <Icon aria-hidden="true" />
    </span>
  )
}

export function SettingsCard({
  title,
  description,
  icon,
  tone,
  headingId,
  children,
}: {
  title: string
  description?: string
  icon: LucideIcon
  tone?: SettingsTone
  headingId?: string
  children: ReactNode
}): ReactElement {
  return (
    <section
      className="profile-card settings-overview-card"
      aria-labelledby={headingId}
      aria-label={headingId ? undefined : title}
    >
      <div className="settings-card-head">
        <SettingsGlyph icon={icon} tone={tone} />
        <div>
          <h2 id={headingId} tabIndex={headingId ? -1 : undefined}>
            {title}
          </h2>
          {description && <p>{description}</p>}
        </div>
      </div>
      {children}
    </section>
  )
}
