import { useEffect, useState } from 'react'
import {
  fetchEmployees,
  fetchRoles,
  hasPermission,
  updateRolePermissions,
} from '../api/rbac'
import UserAvatar from '../components/UserAvatar'

const PERM_KEYS = [
  { key: 'add', label: 'Add' },
  { key: 'view', label: 'View' },
  { key: 'update', label: 'Update' },
  { key: 'delete', label: 'Delete' },
]

export default function PermissionsPage({ user, onUserUpdate }) {
  // Check if the logged-in user has 'update' permission to edit role permissions
  const canUpdate = hasPermission(user, 'update')

  const [roles, setRoles] = useState([])
  const [employees, setEmployees] = useState([])
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    async function loadData() {
      try {
        const [rolesRes, empRes] = await Promise.all([fetchRoles(), fetchEmployees()])
        if (!active) return
        setRoles(rolesRes.roles || [])
        setEmployees(empRes.employees || [])
      } catch (err) {
        if (!active) return
        setError(err.message || 'Failed to load permissions.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadData()
    return () => {
      active = false
    }
  }, [])

  async function handleTogglePermission(role, key) {
    if (!canUpdate) return
    setError('')
    setStatusMessage('')

    const updatedPerms = {
      ...role.permissions,
      [key]: !role.permissions[key],
    }

    try {
      const data = await updateRolePermissions(role.id, updatedPerms)
      const updatedRole = data.role

      setRoles((prev) =>
        prev.map((r) => (r.id === updatedRole.id ? updatedRole : r)),
      )
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.role_id === updatedRole.id
            ? { ...emp, permissions: updatedRole.permissions }
            : emp,
        ),
      )

      if (user.role_id === updatedRole.id) {
        onUserUpdate({ ...user, permissions: updatedRole.permissions })
      }

      setStatusMessage(
        `Updated permissions for "${updatedRole.name}" role.`,
      )
    } catch (err) {
      setError(err.message || 'Failed to update permissions.')
    }
  }

  return (
    <div className="page-section">
      <div className="section-header">
        <h2>Permissions</h2>
        <p>
          {canUpdate
            ? 'Grant or revoke Add, View, Update, and Delete permissions for each role.'
            : 'View Add, View, Update, and Delete permissions assigned to each role.'}
        </p>
      </div>

      {!canUpdate && (
        <div className="alert alert-info">
          View-only access: You need Update permission to modify role permissions.
        </div>
      )}
      {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="info-card">
        <h3>Role Permissions Matrix</h3>
        {loading ? (
          <p className="muted-text">Loading roles...</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Role</th>
                  {PERM_KEYS.map(({ key, label }) => (
                    <th key={key} className="center-col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => (
                  <tr key={role.id}>
                    <td>
                      <strong>{role.name}</strong>
                      {role.description && (
                        <div className="muted-small">{role.description}</div>
                      )}
                    </td>
                    {PERM_KEYS.map(({ key }) => (
                      <td key={key} className="center-col">
                        <input
                          type="checkbox"
                          className="perm-checkbox"
                          disabled={!canUpdate}
                          checked={Boolean(role.permissions?.[key])}
                          onChange={() => handleTogglePermission(role, key)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="info-card">
        <h3>Employee Effective Permissions (by Role)</h3>
        {loading ? (
          <p className="muted-text">Loading employees...</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Role</th>
                  {PERM_KEYS.map(({ key, label }) => (
                    <th key={key} className="center-col">
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <UserAvatar name={emp.name} picture={emp.profile_picture} />
                    </td>
                    <td>
                      <span className="role-pill">{emp.role_name}</span>
                    </td>
                    {PERM_KEYS.map(({ key }) => (
                      <td key={key} className="center-col">
                        <span
                          className={
                            emp.permissions?.[key] ? 'status-yes' : 'status-no'
                          }
                        >
                          {emp.permissions?.[key] ? 'Granted' : 'No'}
                        </span>
                      </td>
                    ))}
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
