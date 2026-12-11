import { useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { fetchMyProfile } from './api/rbac'
import { logoutUser } from './api/auth'
import DashboardLayout from './components/DashboardLayout'
import AttendancePage from './pages/AttendancePage'
import CalendarPage from './pages/CalendarPage'
import EmployeesPage from './pages/EmployeesPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import MyProfilePage from './pages/MyProfilePage'
import PermissionsPage from './pages/PermissionsPage'
import RegisterPage from './pages/RegisterPage'
import RolesPage from './pages/RolesPage'

const STORAGE_KEY = 'rbac_user'
const ATTENDANCE_KEY = 'rbac_attendance_id'
const THEME_KEY = 'rbac_theme'

function loadStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function loadStoredTheme() {
  const saved = localStorage.getItem(THEME_KEY)
  return saved === 'dark' ? 'dark' : 'light'
}

export default function App() {
  const [user, setUser] = useState(loadStoredUser)
  const [theme, setTheme] = useState(loadStoredTheme)

  // Apply the selected light or dark theme to the root HTML element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  // Keep the logged-in user's role and permissions synced with the database
  useEffect(() => {
    if (!user?.id) return
    let active = true
    fetchMyProfile()
      .then((data) => {
        if (!active || !data.user) return
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data.user))
        setUser(data.user)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [user?.id])

  function handleToggleTheme() {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }

  function handleLogin(loggedInUser, attendanceId) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loggedInUser))
    if (attendanceId) {
      localStorage.setItem(ATTENDANCE_KEY, String(attendanceId))
    }
    setUser(loggedInUser)
  }

  function handleUserUpdate(updatedUser) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedUser))
    setUser(updatedUser)
  }

  async function handleLogout() {
    const attendanceId = localStorage.getItem(ATTENDANCE_KEY)
    try {
      await logoutUser({
        userId: user?.id,
        attendanceId: attendanceId ? Number(attendanceId) : null,
      })
    } catch {
      // Ignore network errors on logout
    }
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(ATTENDANCE_KEY)
    setUser(null)
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<Navigate to={user ? '/home' : '/register'} replace />}
        />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/login"
          element={
            user ? <Navigate to="/home" replace /> : <LoginPage onLogin={handleLogin} />
          }
        />

        <Route
          element={
            user ? (
              <DashboardLayout
                user={user}
                theme={theme}
                onToggleTheme={handleToggleTheme}
              />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        >
          <Route path="/home" element={<HomePage />} />
          <Route
            path="/roles"
            element={<RolesPage user={user} onUserUpdate={handleUserUpdate} />}
          />
          <Route
            path="/permissions"
            element={<PermissionsPage user={user} onUserUpdate={handleUserUpdate} />}
          />
          <Route path="/employees" element={<EmployeesPage user={user} />} />
          <Route path="/attendance" element={<AttendancePage user={user} />} />
          <Route path="/calendar" element={<CalendarPage user={user} />} />
          <Route
            path="/profile"
            element={
              <MyProfilePage
                user={user}
                onUserUpdate={handleUserUpdate}
                onLogout={handleLogout}
              />
            }
          />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
