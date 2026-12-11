import { NavLink, Outlet } from 'react-router'

export function SettingsLayout() {
  return (
    <div className="settings-page stack">
      <div className="pagehead">
        <h1>Settings</h1>
      </div>
      <div className="segment" aria-label="Settings sections">
        <NavLink className="pill" to="workspace">
          Workspace
        </NavLink>
        <NavLink className="pill" to="preferences">
          Preferences
        </NavLink>
        <NavLink className="pill" to="notifications">
          Notifications
        </NavLink>
        <NavLink className="pill" to="profile">
          Profile
        </NavLink>
      </div>
      <Outlet />
    </div>
  )
}
