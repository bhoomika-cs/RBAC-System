async function postJson(url, payload) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.error || 'Request failed')
  }
  return data
}

export function registerUser({ name, email, password }) {
  return postJson('/api/auth/register', { name, email, password })
}

export function loginUser({ email, password }) {
  return postJson('/api/auth/login', { email, password })
}

export function logoutUser({ userId, attendanceId }) {
  return postJson('/api/auth/logout', {
    user_id: userId,
    attendance_id: attendanceId,
  })
}
