import { Bell, UserRound } from 'lucide-react'
import { useEffect } from 'react'
import type { ReactElement } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import './settings.css'

export function SettingsLayout(): ReactElement {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (!hash) return
    const frame = window.requestAnimationFrame(() => {
      const anchor = document.getElementById(hash.slice(1))
      anchor?.scrollIntoView({ block: 'nearest' })
      anchor?.focus({ preventScroll: true })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pathname, hash])

  return (
    <div className="settings-page settings-workspace">
      <div className="settings-bar">
        <p className="settings-title">Settings</p>
        <nav aria-label="Settings sections" className="settings-nav">
          <NavLink to="profile">
            <UserRound size={18} aria-hidden="true" /> Profile
          </NavLink>
          <NavLink to="notifications">
            <Bell size={18} aria-hidden="true" /> Notifications
          </NavLink>
        </nav>
      </div>
      <div className="settings-content">
        <Outlet />
      </div>
    </div>
  )
}
