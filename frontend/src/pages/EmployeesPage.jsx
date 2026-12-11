import { useEffect, useState } from 'react'
import { fetchUserRoles } from '../api/rbac'
import UserAvatar from '../components/UserAvatar'

export default function EmployeesPage() {
  const [employees, setEmployees] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  // Load employee records from the 'userroles' table in PostgreSQL
  useEffect(() => {
    async function loadEmployees() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchUserRoles()
        setEmployees(data.userroles || [])
      } catch (err) {
        setError(err.message || 'Failed to load employees.')
      } finally {
        setLoading(false)
      }
    }
    loadEmployees()
  }, [])

  return (
    <div className="page-section">
      <div className="section-header">
        <h2>Employees</h2>
        <p>All registered employees with their profile picture, email, and current role.</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="info-card">
        {loading ? (
          <p className="muted-text">Loading employees...</p>
        ) : employees.length === 0 ? (
          <p className="muted-text">No registered employees found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Current Role</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td>{emp.id}</td>
                    <td>
                      <UserAvatar name={emp.name} picture={emp.profile_picture} />
                    </td>
                    <td>{emp.email}</td>
                    <td>
                      <span className="role-pill">{emp.current_role}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
