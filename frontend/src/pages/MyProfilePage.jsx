import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { updateProfile } from '../api/rbac'

const PERMISSION_LABELS = [
  { key: 'add', label: 'Add' },
  { key: 'view', label: 'View' },
  { key: 'update', label: 'Update' },
  { key: 'delete', label: 'Delete' },
]

// Helper to get user initials when no profile picture is set
function getInitials(name) {
  if (!name) return 'U'
  const parts = name.trim().split(/\s+/)
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('')
}

export default function MyProfilePage({ user, onUserUpdate, onLogout }) {
  const navigate = useNavigate()
  const [statusMessage, setStatusMessage] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const perms = user.permissions || {}

  // Read the selected image file and save it to the database
  function handlePictureChange(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setError('')
    setStatusMessage('')

    const reader = new FileReader()
    reader.onload = async () => {
      setSaving(true)
      try {
        const data = await updateProfile({ profile_picture: reader.result })
        onUserUpdate(data.user)
        setStatusMessage('Profile picture updated.')
      } catch (err) {
        setError(err.message || 'Could not update profile picture.')
      } finally {
        setSaving(false)
      }
    }
    reader.readAsDataURL(file)
  }

  // Clear the saved profile picture
  async function handleRemovePicture() {
    setError('')
    setStatusMessage('')
    setSaving(true)
    try {
      const data = await updateProfile({ profile_picture: '' })
      onUserUpdate(data.user)
      setStatusMessage('Profile picture removed.')
    } catch (err) {
      setError(err.message || 'Could not remove profile picture.')
    } finally {
      setSaving(false)
    }
  }

  function handleLogout() {
    onLogout()
    navigate('/login')
  }

  const joinedDate = user.created_at
    ? new Date(user.created_at).toLocaleDateString()
    : 'N/A'

  return (
    <div className="page-section">
      <div className="section-header">
        <h2>My Profile</h2>
        <p>View your account details, profile picture, assigned role, and active permissions.</p>
      </div>

      {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="info-card profile-card">
        <div className="profile-header-row">
          <div className="profile-avatar-large">
            {user.profile_picture ? (
              <img
                src={user.profile_picture}
                alt={user.name}
                className="profile-avatar-img"
              />
            ) : (
              <span>{getInitials(user.name)}</span>
            )}
          </div>

          <div className="profile-upload-controls">
            <h3>{user.name}</h3>
            <p className="muted-text">{user.email}</p>
            <div className="profile-btn-row">
              <label className="btn-outline upload-label">
                {saving ? 'Saving...' : 'Upload Profile Picture'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePictureChange}
                  disabled={saving}
                  hidden
                />
              </label>
              {user.profile_picture && (
                <button
                  type="button"
                  className="btn-danger-sm"
                  onClick={handleRemovePicture}
                  disabled={saving}
                >
                  Remove Picture
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="card-grid">
        <div className="info-card">
          <h3>Account Information</h3>
          <div className="user-details">
            <div>
              <span className="detail-label">Name:</span> {user.name}
            </div>
            <div>
              <span className="detail-label">Email:</span> {user.email}
            </div>
            <div>
              <span className="detail-label">Assigned Role:</span>{' '}
              <span className="role-pill">{user.role_name || 'Employee'}</span>
            </div>
            <div>
              <span className="detail-label">Joined On:</span> {joinedDate}
            </div>
          </div>
        </div>

        <div className="info-card">
          <h3>Active Permissions</h3>
          <div className="perm-badges">
            {PERMISSION_LABELS.map(({ key, label }) => (
              <span
                key={key}
                className={perms[key] ? 'perm-badge allowed' : 'perm-badge denied'}
              >
                {label}: {perms[key] ? 'Allowed' : 'Denied'}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div>
        <button type="button" className="btn-logout" onClick={handleLogout}>
          Logout
        </button>
      </div>
    </div>
  )
}
