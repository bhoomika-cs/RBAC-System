function getStoredUserId() {
  try {
    const raw = localStorage.getItem('rbac_user')
    const parsed = raw ? JSON.parse(raw) : null
    return parsed?.id ?? null
  } catch {
    return null
  }
}

export function hasPermission(user, permKey) {
  // Admin always has all permissions; other roles use their granted permissions
  const roleName = (user?.role_name || '').trim().toLowerCase()
  if (roleName === 'admin') return true
  return Boolean(user?.permissions?.[permKey])
}

async function requestJson(url, options = {}) {
  const userId = getStoredUserId()
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(userId ? { 'X-User-Id': String(userId) } : {}),
      ...(options.headers || {}),
    },
    ...options,
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Request failed')
  }
  return data
}

export function fetchRoles() {
  return requestJson('/api/roles')
}

export function createRole(payload) {
  return requestJson('/api/roles', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateRole(roleId, payload) {
  return requestJson(`/api/roles/${roleId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteRole(roleId) {
  return requestJson(`/api/roles/${roleId}`, {
    method: 'DELETE',
  })
}

export function updateRolePermissions(roleId, permissions) {
  return requestJson(`/api/roles/${roleId}/permissions`, {
    method: 'PUT',
    body: JSON.stringify(permissions),
  })
}

export function fetchEmployees() {
  return requestJson('/api/employees')
}

export function fetchUserRoles() {
  return requestJson('/api/userroles')
}

export function fetchPages() {
  return requestJson('/api/pages')
}

export function assignEmployeeRole(userId, roleId) {
  return requestJson(`/api/employees/${userId}/role`, {
    method: 'PUT',
    body: JSON.stringify({ role_id: roleId }),
  })
}

export function fetchAttendance() {
  return requestJson('/api/attendance')
}

export function fetchCalendarEvents() {
  return requestJson('/api/calendar')
}

export function createCalendarEvent(payload) {
  return requestJson('/api/calendar', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateCalendarEvent(eventId, payload) {
  return requestJson(`/api/calendar/${eventId}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteCalendarEvent(eventId) {
  return requestJson(`/api/calendar/${eventId}`, {
    method: 'DELETE',
  })
}

export function fetchMyProfile() {
  return requestJson('/api/profile')
}

export function updateProfile(payload) {
  return requestJson('/api/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}
