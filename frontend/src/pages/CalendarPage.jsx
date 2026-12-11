import { useEffect, useState } from 'react'
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  hasPermission,
  updateCalendarEvent,
} from '../api/rbac'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function CalendarPage({ user }) {
  // Check user's granted permissions for adding, updating, and deleting calendar events
  const canAdd = hasPermission(user, 'add')
  const canUpdate = hasPermission(user, 'update')
  const canDelete = hasPermission(user, 'delete')

  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [events, setEvents] = useState([])
  const [title, setTitle] = useState('')
  const [eventDate, setEventDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  )
  const [description, setDescription] = useState('')

  // State for editing an existing calendar event
  const [editingEventId, setEditingEventId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const [error, setError] = useState('')
  const [statusMessage, setStatusMessage] = useState('')

  useEffect(() => {
    async function loadEvents() {
      try {
        const data = await fetchCalendarEvents()
        setEvents(data.events || [])
      } catch (err) {
        setError(err.message || 'Failed to load calendar events.')
      }
    }
    loadEvents()
  }, [])

  async function handleAddEvent(e) {
    e.preventDefault()
    if (!canAdd) return

    setError('')
    setStatusMessage('')
    if (!title.trim() || !eventDate) {
      setError('Event title and date are required.')
      return
    }

    try {
      const data = await createCalendarEvent({
        title: title.trim(),
        event_date: eventDate,
        description: description.trim(),
        created_by_id: user.id,
      })
      setEvents((prev) =>
        [...prev, data.event].sort((a, b) =>
          a.event_date.localeCompare(b.event_date),
        ),
      )
      setTitle('')
      setDescription('')
      setStatusMessage('Calendar event added.')
    } catch (err) {
      setError(err.message || 'Could not add event.')
    }
  }

  // Open the edit form for a selected calendar event
  function startEditingEvent(ev) {
    if (!canUpdate) return
    setError('')
    setStatusMessage('')
    setEditingEventId(ev.id)
    setEditTitle(ev.title)
    setEditDate(ev.event_date)
    setEditDescription(ev.description || '')
  }

  function cancelEditingEvent() {
    setEditingEventId(null)
    setEditTitle('')
    setEditDate('')
    setEditDescription('')
  }

  // Save updated calendar event to the database
  async function handleUpdateEvent(e) {
    e.preventDefault()
    if (!canUpdate || !editingEventId) return

    setError('')
    setStatusMessage('')
    if (!editTitle.trim() || !editDate) {
      setError('Event title and date are required.')
      return
    }

    try {
      const data = await updateCalendarEvent(editingEventId, {
        title: editTitle.trim(),
        event_date: editDate,
        description: editDescription.trim(),
      })
      const updatedEvent = data.event
      setEvents((prev) =>
        prev
          .map((ev) => (ev.id === updatedEvent.id ? updatedEvent : ev))
          .sort((a, b) => a.event_date.localeCompare(b.event_date)),
      )
      cancelEditingEvent()
      setStatusMessage('Calendar event updated.')
    } catch (err) {
      setError(err.message || 'Could not update event.')
    }
  }

  async function handleDelete(eventId) {
    if (!canDelete) return

    setError('')
    setStatusMessage('')
    try {
      await deleteCalendarEvent(eventId)
      setEvents((prev) => prev.filter((ev) => ev.id !== eventId))
      if (editingEventId === eventId) {
        cancelEditingEvent()
      }
      setStatusMessage('Event deleted.')
    } catch (err) {
      setError(err.message || 'Could not delete event.')
    }
  }

  const year = currentMonth.getFullYear()
  const month = currentMonth.getMonth()
  const firstDayOffset = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const monthLabel = currentMonth.toLocaleString('default', {
    month: 'long',
    year: 'numeric',
  })

  const cells = []
  for (let i = 0; i < firstDayOffset; i += 1) {
    cells.push(null)
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(day)
  }

  function formatDayKey(day) {
    const mm = String(month + 1).padStart(2, '0')
    const dd = String(day).padStart(2, '0')
    return `${year}-${mm}-${dd}`
  }

  return (
    <div className="page-section">
      <div className="section-header">
        <h2>Calendar</h2>
        <p>View monthly schedule and manage events according to your permissions.</p>
      </div>

      {!canAdd && !canUpdate && !canDelete && (
        <div className="alert alert-info">
          View-only calendar: You need Add, Update, or Delete permission to modify events.
        </div>
      )}
      {statusMessage && <div className="alert alert-success">{statusMessage}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {canAdd && (
        <div className="info-card">
          <h3>Add Event</h3>
          <form className="inline-form" onSubmit={handleAddEvent}>
            <input
              type="text"
              placeholder="Event title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Notes (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <button type="submit" className="btn-primary btn-compact">
              Add Event
            </button>
          </form>
        </div>
      )}

      {canUpdate && editingEventId && (
        <div className="info-card">
          <h3>Edit Event</h3>
          <form className="inline-form" onSubmit={handleUpdateEvent}>
            <input
              type="text"
              placeholder="Event title"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
            />
            <input
              type="date"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              required
            />
            <input
              type="text"
              placeholder="Notes (optional)"
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
            />
            <button type="submit" className="btn-primary btn-compact">
              Save Changes
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={cancelEditingEvent}
            >
              Cancel
            </button>
          </form>
        </div>
      )}

      <div className="info-card">
        <div className="calendar-header">
          <button
            type="button"
            className="btn-outline"
            onClick={() => setCurrentMonth(new Date(year, month - 1, 1))}
          >
            Previous
          </button>
          <h3>{monthLabel}</h3>
          <button
            type="button"
            className="btn-outline"
            onClick={() => setCurrentMonth(new Date(year, month + 1, 1))}
          >
            Next
          </button>
        </div>

        <div className="calendar-grid">
          {WEEKDAYS.map((day) => (
            <div key={day} className="calendar-weekday">
              {day}
            </div>
          ))}
          {cells.map((day, idx) => {
            if (!day) {
              return <div key={`empty-${idx}`} className="calendar-cell empty" />
            }
            const dateStr = formatDayKey(day)
            const dayEvents = events.filter((ev) => ev.event_date === dateStr)
            return (
              <div key={dateStr} className="calendar-cell">
                <div className="calendar-day-num">{day}</div>
                {dayEvents.map((ev) => (
                  <div key={ev.id} className="calendar-event-chip" title={ev.description}>
                    <span className="chip-title">{ev.title}</span>
                    <div className="chip-actions">
                      {canUpdate && (
                        <button
                          type="button"
                          className="chip-edit"
                          onClick={() => startEditingEvent(ev)}
                          aria-label={`Edit ${ev.title}`}
                          title="Edit event"
                        >
                          ✎
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          className="chip-delete"
                          onClick={() => handleDelete(ev.id)}
                          aria-label={`Delete ${ev.title}`}
                          title="Delete event"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
