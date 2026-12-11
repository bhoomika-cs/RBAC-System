import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { fetchPages } from '../api/rbac'

// Fallback sidebar links shown immediately while pages load from the database
const DEFAULT_NAV_ITEMS = [
  { to: '/home', label: 'Home' },
  { to: '/roles', label: 'Roles' },
  { to: '/permissions', label: 'Permissions' },
  { to: '/employees', label: 'Employees' },
  { to: '/attendance', label: 'Attendance' },
  { to: '/calendar', label: 'Calendar' },
]

// Helper to get user initials for the profile logo when no picture is uploaded
function getInitials(name) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('')
}

// Moon icon shown when light theme is active
function MoonIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  )
}

// Sun icon shown when dark theme is active
function SunIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  )
}

export default function DashboardLayout({ user, theme, onToggleTheme }) {
  const location = useLocation()
  const [navItems, setNavItems] = useState(DEFAULT_NAV_ITEMS)

  // Load sidebar pages from the 'pages' table in PostgreSQL
  useEffect(() => {
    let active = true
    fetchPages()
      .then((data) => {
        if (!active || !data.pages?.length) return
        const sidebarPages = data.pages
          .filter((p) => p.route_path !== '/profile')
          .map((p) => ({ to: p.route_path, label: p.page_name }))
        if (sidebarPages.length > 0) {
          setNavItems(sidebarPages)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  // Show the Home top navigation bar ONLY on the /home page
  const isHomePage = location.pathname === '/home'

  // Reusable theme toggle (Moon/Sun icon) + profile logo shown in the top-right corner
  const topRightControls = (
    <div className="topbar-actions">
      <button
        type="button"
        className="btn-theme-toggle"
        onClick={onToggleTheme}
        title={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
        aria-label={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
      >
        {theme === 'light' ? <MoonIcon /> : <SunIcon />}
      </button>

      <Link to="/profile" className="profile-logo-btn" title="My Profile">
        {user.profile_picture ? (
          <img
            src={user.profile_picture}
            alt={user.name}
            className="profile-logo-img"
          />
        ) : (
          <span className="profile-logo-initials">{getInitials(user.name)}</span>
        )}
      </Link>
    </div>
  )

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span>WorkSphere</span>
        </div>

        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                isActive ? 'nav-link active' : 'nav-link'
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="dashboard-main">
        {isHomePage ? (
          <header className="topbar">
            <div>
              <h1 className="topbar-heading">Home</h1>
              <p className="topbar-greeting">
                Welcome, <strong>{user.name}</strong>
                <span className="role-pill">{user.role_name || 'Employee'}</span>
              </p>
            </div>

            {topRightControls}
          </header>
        ) : (
          <div className="profile-corner-bar">{topRightControls}</div>
        )}

        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
