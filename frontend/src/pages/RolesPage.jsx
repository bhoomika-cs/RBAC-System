import { useEffect, useState } from 'react'
import {
  assignEmployeeRole,
  createRole,
  deleteRole,
  fetchEmployees,
  fetchRoles,
  hasPermission,
  updateRole,
} from '../api/rbac'
import UserAvatar from '../components/UserAvatar'

export default function RolesPage({ user, onUserUpdate }) {
  // Check which actions the logged-in user is allowed to perform
  const canAdd = hasPermission(user, 'add')
  const canUpdate = hasPermission(user, 'update')
  const canDelete = hasPermission(user, 'delete')

  const [roles, setRoles] = useState([])
  const [employees, setEmployees] = useState([])
  const [newRoleName, setNewRoleName] = useState('')
  const [newRoleDesc, setNewRoleDesc] = useState('')

  // State for editing an existing role's name and description
  const [editingRoleId, setEditingRoleId] = useState(null)
  const [editRoleName, setEditRoleName] = useState('')
  const [editRoleDesc, setEditRoleDesc] = useState('')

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
        setError(err.message || 'Failed to load roles and employees.')
      } finally {
        if (active) setLoading(false)
      }
    }
    loadData()
    return () => {
      active = false
    }
  }, [])

  async function handleCreateRole(event) {
    event.preventDefault()
    if (!canAdd) return
    setError('')
    setStatusMessage('')
    if (!newRoleName.trim()) {
      setError('Role name is required.')
      return
    }

    try {
      const data = await createRole({
        name: newRoleName.trim(),
        description: newRoleDesc.trim(),
      })
      setRoles((prev) => [...prev, data.role])
      setNewRoleName('')
      setNewRoleDesc('')
      setStatusMessage(`Role "${data.role.name}" created.`)
    } catch (err) {
      setError(err.message || 'Could not create role.')
    }
  }

  // Start editing a role row
  function startEditingRole(role) {
    setError('')
    setStatusMessage('')
    setEditingRoleId(role.id)
    setEditRoleName(role.name)
    setEditRoleDesc(role.description || '')
  }

  function cancelEditingRole() {
    setEditingRoleId(null)
    setEditRoleName('')
    setEditRoleDesc('')
  }

  // Save updated role name and description to the database
  async function handleSaveRole(roleId) {
    if (!canUpdate) return
    setError('')
    setStatusMessage('')
    if (!editRoleName.trim()) {
      setError('Role name is required.')
      return
    }

    try {
      const data = await updateRole(roleId, {
        name: editRoleName.trim(),
        description: editRoleDesc.trim(),
      })
      const updatedRole = data.role
      setRoles((prev) =>
        prev.map((r) => (r.id === updatedRole.id ? updatedRole : r)),
      )
      // Update employees list in case the role name changed
      setEmployees((prev) =>
        prev.map((emp) =>
          emp.role_id === updatedRole.id
            ? { ...emp, role_name: updatedRole.name }
            : emp,
        ),
      )
      if (user.role_id === updatedRole.id) {
        onUserUpdate({ ...user, role_name: updatedRole.name })
      }
      cancelEditingRole()
      setStatusMessage(`Role "${updatedRole.name}" updated.`)
    } catch (err) {
      setError(err.message || 'Could not update role.')
    }
  }

  async function handleDeleteRole(role) {
    if (!canDelete) return
    setError('')
    setStatusMessage('')
    try {
      await deleteRole(role.id)
      setRoles((prev) => prev.filter((r) => r.id !== role.id))
      setStatusMessage(`Role "${role.name}" deleted.`)
    } catch (err) {
      setError(err.message || 'Could not delete role.')
    }
  }

  async function handleAssignRole(employeeId, roleId) {
    if (!canUpdate) return
    setError('')
    setStatusMessage('')
    try {
      const data = await assignEmployeeRole(employeeId, Number(roleId))
      const updated = data.employee
      setEmployees((prev) =>
        prev.map((emp) => (emp.id === updated.id ? updated : emp)),
      )
      if (updated.id === user.id) {
        onUserUpdate(updated)
      }
      setStatusMessage(
        `Assigned role "${updated.role_name}" to ${updated.name}.`,
      )
    } catch (err) {
      setError(err.message || 'Could not assign role.')
    }
  }

  const showRoleActions = canUpdate || canDelete

  return (
    <div className="page-section">
      <div className="section-header">
        <h2>Roles Management</h2>
        <p>Manage roles, descriptions, and employee role assignments according to your permissions.</p>
      </div>

      {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {canAdd && (
        <div className="info-card">
          <h3>Create New Role</h3>
          <form className="inline-form" onSubmit={handleCreateRole}>
            <input
              type="text"
              placeholder="Role name (e.g. Team Lead)"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Description (optional)"
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
            />
            <button type="submit" className="btn-primary btn-compact">
              Add Role
            </button>
          </form>
        </div>
      )}

      <div className="info-card">
        <h3>Available Roles</h3>
        {loading ? (
          <p className="muted-text">Loading roles...</p>
        ) : roles.length === 0 ? (
          <p className="muted-text">No roles found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Role</th>
                  <th>Description</th>
                  {showRoleActions && <th className="center-col">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {roles.map((role) => {
                  const isEditing = editingRoleId === role.id
                  const isAdminRole = role.name.toLowerCase() === 'admin'

                  return (
                    <tr key={role.id}>
                      <td>
                        {isEditing ? (
                          <input
                            type="text"
                            className="table-input"
                            value={editRoleName}
                            disabled={isAdminRole}
                            onChange={(e) => setEditRoleName(e.target.value)}
                          />
                        ) : (
                          <span className="role-pill">{role.name}</span>
                        )}
                      </td>
                      <td>
                        {isEditing ? (
                          <input
                            type="text"
                            className="table-input"
                            placeholder="Description"
                            value={editRoleDesc}
                            onChange={(e) => setEditRoleDesc(e.target.value)}
                          />
                        ) : (
                          role.description || '—'
                        )}
                      </td>
                      {showRoleActions && (
                        <td className="center-col">
                          <div className="action-btn-group">
                            {isEditing ? (
                              <>
                                <button
                                  type="button"
                                  className="btn-save-sm"
                                  onClick={() => handleSaveRole(role.id)}
                                >
                                  Save
                                </button>
                                <button
                                  type="button"
                                  className="btn-outline btn-sm"
                                  onClick={cancelEditingRole}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                {canUpdate && (
                                  <button
                                    type="button"
                                    className="btn-outline btn-sm"
                                    onClick={() => startEditingRole(role)}
                                  >
                                    Edit
                                  </button>
                                )}
                                {canDelete && !isAdminRole && (
                                  <button
                                    type="button"
                                    className="btn-danger-sm"
                                    onClick={() => handleDeleteRole(role)}
                                  >
                                    Delete
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="info-card">
        <h3>{canUpdate ? 'Assign Role to Employee' : 'Employee Roles'}</h3>
        {loading ? (
          <p className="muted-text">Loading employees...</p>
        ) : employees.length === 0 ? (
          <p className="muted-text">No registered employees found.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Current Role</th>
                  {canUpdate && <th>Assign Role</th>}
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp.id}>
                    <td>
                      <UserAvatar name={emp.name} picture={emp.profile_picture} />
                    </td>
                    <td>{emp.email}</td>
                    <td>
                      <span className="role-pill">{emp.role_name}</span>
                    </td>
                    {canUpdate && (
                      <td>
                        <select
                          className="role-select"
                          value={emp.role_id || ''}
                          onChange={(e) => handleAssignRole(emp.id, e.target.value)}
                        >
                          <option value="" disabled>
                            Select role
                          </option>
                          {roles.map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.name}
                            </option>
                          ))}
                        </select>
                      </td>
                    )}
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
