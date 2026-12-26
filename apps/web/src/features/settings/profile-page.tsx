import {
  ChevronDown,
  Globe2,
  Layers3,
  Mail,
  Monitor,
  Pencil,
  Shield,
  SlidersHorizontal,
} from 'lucide-react'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Link, useLocation } from 'react-router'
import { ErrorNotice, Loading, RequestFailure } from '../../app/feedback'
import { SignOut } from '../../app/layouts'
import profileLeaves from '../../assets/auth-leaves.webp'
import { VerificationStatus } from '../auth/account-security'
import { ModuleForm } from '../workspace/module-form'
import { useModules, useSavePreferences } from '../workspace/workspace-api'
import { useWorkspace } from '../workspace/workspace-context'
import { AccountData } from './account-data'
import { AppearanceSettings } from './appearance-settings'
import { EditProfileName } from './edit-profile-name'
import { RegionalPreferences } from './preferences-page'
import { ProfileSpaces } from './profile-spaces'
import { SettingsCard, SettingsGlyph } from './settings-card'

const weekDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export function ProfilePage(): ReactElement {
  const { account, preferences } = useWorkspace()
  const { hash } = useLocation()
  const modules = useModules(account.id)
  const save = useSavePreferences(account.id)
  const [editing, setEditing] = useState(false)
  const [nameSaved, setNameSaved] = useState(false)

  return (
    <div className="profile-page settings-dashboard">
      <div className="settings-page-heading">
        <h1>Profile</h1>
      </div>
      <section className="profile-identity profile-card" aria-label="Dayfold account">
        <img className="profile-leaves" src={profileLeaves} alt="" />
        <span className="profile-avatar" aria-hidden="true">
          {[...account.name.trim()][0]?.toLocaleUpperCase() || 'D'}
        </span>
        <div className="profile-identity-text">
          <h2>{account.name}</h2>
          <p>{account.email}</p>
          {nameSaved && (
            <p className="profile-status" role="status">
              Name saved.
            </p>
          )}
        </div>
        <button
          className="pill"
          type="button"
          onClick={() => {
            setNameSaved(false)
            setEditing(true)
          }}
        >
          <Pencil size={16} aria-hidden="true" /> Edit name
        </button>
      </section>
      <div className="settings-grid">
        <ProfileSpaces />
        <SettingsCard
          title="Planner defaults"
          icon={SlidersHorizontal}
          tone="slate"
          headingId="profile-preferences"
        >
          <div className="profile-control">
            <label htmlFor="profile-start-of-week">Start of week</label>
            <select
              id="profile-start-of-week"
              value={
                save.isPending
                  ? (save.variables?.firstDayOfWeek ?? preferences.firstDayOfWeek)
                  : preferences.firstDayOfWeek
              }
              disabled={save.isPending}
              onChange={(event) => save.mutate({ firstDayOfWeek: Number(event.target.value) })}
            >
              {weekDays.map((day, index) => (
                <option key={day} value={index}>
                  {day}
                </option>
              ))}
            </select>
          </div>
          {save.error && <ErrorNotice error={save.error} />}
          <p className="profile-status" role="status">
            {save.isPending ? 'Saving preferences…' : save.isSuccess ? 'Preferences saved.' : ''}
          </p>
          <section className="profile-region" aria-labelledby="regional">
            <h3 id="regional" tabIndex={-1}>
              <SettingsGlyph icon={Globe2} tone="sand" /> Language &amp; region
            </h3>
            <RegionalPreferences />
          </section>
        </SettingsCard>
      </div>
      <SettingsCard title="Appearance" icon={Monitor} tone="rose" headingId="appearance">
        <AppearanceSettings />
      </SettingsCard>
      <div className="settings-grid">
        <SettingsCard
          title="Data & privacy"
          icon={Shield}
          description="Export your data or permanently delete your account."
          headingId="privacy"
        >
          <AccountData key={account.id} accountId={account.id} />
        </SettingsCard>
        <SettingsCard title="Account access" icon={Mail} tone="slate" headingId="profile-account">
          <VerificationStatus account={account}>
            <SignOut />
          </VerificationStatus>
        </SettingsCard>
      </div>
      <details
        className="profile-card settings-disclosure settings-capabilities"
        open={hash === '#capabilities' || undefined}
      >
        <summary id="capabilities">
          <SettingsGlyph icon={Layers3} tone="slate" />
          <span className="settings-row-text">
            <strong>Planner tools</strong>
            <small>Enable tools, edit display names or change their order.</small>
          </span>
          <ChevronDown size={17} aria-hidden="true" />
        </summary>
        <section aria-labelledby="workspace-modules">
          <div className="cardhead">
            <h2 id="workspace-modules">Your modules</h2>
            <Link className="pill" to="/settings/tour">
              Take the tour
            </Link>
          </div>
          <p className="profile-caption">
            Disabling a tool pauses its calendar entries and future reminders.
          </p>
          {modules.isPending ? (
            <Loading />
          ) : modules.data ? (
            <ModuleForm accountId={account.id} initial={modules.data.modules} />
          ) : (
            <RequestFailure error={modules.error} retry={() => void modules.refetch()} />
          )}
        </section>
      </details>
      {editing && (
        <EditProfileName
          account={account}
          onClose={() => setEditing(false)}
          onSave={() => {
            setEditing(false)
            setNameSaved(true)
          }}
        />
      )}
    </div>
  )
}
