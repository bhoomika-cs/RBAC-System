import { Link } from 'react-router-dom'

export default function HomePage() {
  return (
    <div className="page-section">
      <div className="section-header">
        <h2>Dashboard Overview</h2>
        <p>Manage roles, permissions, employees, attendance, and calendar events.</p>
      </div>

      {/* Short introduction explaining what this RBAC system does */}
      <div className="info-card">
        <h3>About WorkSphere RBAC</h3>
        <p className="about-paragraph">
          WorkSphere is an Employee Role-Based Access Control (RBAC) system designed to
          keep workplace operations organized and secure. Administrators, Managers, and
          HR can assign roles to employees and control who is allowed to add, view,
          update, or delete records. The portal also keeps a central directory of
          registered employees, records attendance automatically with login dates and
          times, and provides a shared team calendar for upcoming events.
        </p>
      </div>

      <div className="info-card">
        <h3>Quick Navigation</h3>
        <div className="quick-links">
          <Link to="/roles" className="quick-link-card">
            <strong>Roles</strong>
            <span>Assign roles to employees &amp; manage role definitions</span>
          </Link>
          <Link to="/permissions" className="quick-link-card">
            <strong>Permissions</strong>
            <span>Configure Add, View, Update, and Delete access by role</span>
          </Link>
          <Link to="/employees" className="quick-link-card">
            <strong>Employees</strong>
            <span>View all registered employees and their roles</span>
          </Link>
          <Link to="/attendance" className="quick-link-card">
            <strong>Attendance</strong>
            <span>Track login name, date, and time records</span>
          </Link>
          <Link to="/calendar" className="quick-link-card">
            <strong>Calendar</strong>
            <span>View and schedule team calendar events</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
