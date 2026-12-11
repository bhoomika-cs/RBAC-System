import { useEffect, useState } from 'react'
import { fetchAttendance } from '../api/rbac'
import UserAvatar from '../components/UserAvatar'

export default function AttendancePage() {
  const [records, setRecords] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadAttendance() {
      setLoading(true)
      setError('')
      try {
        const data = await fetchAttendance()
        setRecords(data.attendance || [])
      } catch (err) {
        setError(err.message || 'Failed to load attendance records.')
      } finally {
        setLoading(false)
      }
    }
    loadAttendance()
  }, [])

  return (
    <div className="page-section">
      <div className="section-header">
        <h2>Attendance</h2>
        <p>Login history showing employee name, login date, login time (IST), and logout time (IST).</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="info-card">
        {loading ? (
          <p className="muted-text">Loading attendance logs...</p>
        ) : records.length === 0 ? (
          <p className="muted-text">No login attendance records yet.</p>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Name</th>
                  <th>Login Date</th>
                  <th>Login Time</th>
                  <th>Logout Time</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td>{rec.id}</td>
                    <td>
                      <UserAvatar name={rec.name} picture={rec.profile_picture} />
                    </td>
                    <td>{rec.login_date || rec.date}</td>
                    <td>{rec.login_time || rec.time}</td>
                    <td>{rec.logout_time || 'Active'}</td>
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
