import { useEffect, useMemo, useState } from 'react'
import * as XLSX from 'xlsx'
import './App.css'
import {
  fetchRemoteData,
  fetchRemoteEvents,
  isSupabaseConfigured,
  deleteMachineEventFromRemote,
  saveMachineEventsToRemote,
  saveMachinesToRemote,
  saveUsersToRemote,
} from './lib/supabase'

const STORAGE_KEYS = {
  machines: 'machines-manager-machines',
  users: 'machines-manager-users',
  events: 'machines-manager-events',
}

const readStoredData = (key) => {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const storage = window.localStorage
    if (!storage || typeof storage.getItem !== 'function') {
      return null
    }

    const value = storage.getItem(key)
    return value ? JSON.parse(value) : null
  } catch {
    return null
  }
}

const writeStoredData = (key, data) => {
  if (typeof window === 'undefined') {
    return
  }

  try {
    const storage = window.localStorage
    if (!storage || typeof storage.setItem !== 'function') {
      return
    }

    storage.setItem(key, JSON.stringify(data))
  } catch {
    // Ignore storage write failures in restricted environments.
  }
}

const defaultMachines = [
  { id: 1, name: 'Laser Cutter A', location: 'Workshop 1', created_at: new Date().toISOString() },
  { id: 2, name: 'Assembly Unit 3', location: 'Production Floor', created_at: new Date().toISOString() },
]

const defaultUsers = [
  {
    id: 1,
    fullName: 'Admin User',
    email: 'admin@machinesmanager.com',
    username: 'admin',
    password: 'admin123',
    role: 'Administrator',
    created_at: new Date().toISOString(),
  },
]

const isValid24HourTime = (value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value)

const formatJournalDate = (value) => {
  const date = new Date(value)
  const pad = (part) => String(part).padStart(2, '0')

  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

const formatExportDate = (value) => {
  const date = new Date(value)
  const pad = (part) => String(part).padStart(2, '0')

  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`
}

const parseExportDate = (value, endOfDay = false) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value)

  if (!match) {
    return null
  }

  const [, day, month, year] = match
  const date = new Date(Number(year), Number(month) - 1, Number(day))

  if (
    date.getFullYear() !== Number(year) ||
    date.getMonth() !== Number(month) - 1 ||
    date.getDate() !== Number(day)
  ) {
    return null
  }

  if (endOfDay) {
    date.setHours(23, 59, 59, 999)
  }

  return date
}

function App() {
  const [loginForm, setLoginForm] = useState({ username: '', password: '' })
  const [errorMessage, setErrorMessage] = useState('')
  const [currentUser, setCurrentUser] = useState(null)
  const [machines, setMachines] = useState(defaultMachines)
  const [users, setUsers] = useState(defaultUsers)
  const [machineEvents, setMachineEvents] = useState([])
  const [machineForm, setMachineForm] = useState({ name: '', location: '' })
  const [userForm, setUserForm] = useState({
    fullName: '',
    email: '',
    username: '',
    password: '',
    role: 'Operator',
  })
  const [entryForm, setEntryForm] = useState({ startTime: '', endTime: '', comments: '' })
  const [editingMachineId, setEditingMachineId] = useState(null)
  const [editingUserId, setEditingUserId] = useState(null)
  const [editingEventId, setEditingEventId] = useState(null)
  const [selectedMachineId, setSelectedMachineId] = useState(defaultMachines[0]?.id ?? null)
  const [databaseStatus, setDatabaseStatus] = useState('Local mode')
  const [exportStartDate, setExportStartDate] = useState('')
  const [exportEndDate, setExportEndDate] = useState('')

  useEffect(() => {
    const storedMachines = readStoredData(STORAGE_KEYS.machines)
    const storedUsers = readStoredData(STORAGE_KEYS.users)
    const storedEvents = readStoredData(STORAGE_KEYS.events)

    if (storedMachines?.length) {
      setMachines(storedMachines)
      setSelectedMachineId((previous) => previous ?? storedMachines[0]?.id ?? null)
    }

    if (storedUsers?.length) {
      setUsers(storedUsers)
    }

    if (storedEvents?.length) {
      setMachineEvents(storedEvents)
    }

    if (isSupabaseConfigured()) {
      setDatabaseStatus('Online database connected')
      fetchRemoteData().then(({ machines: remoteMachines, users: remoteUsers }) => {
        if (remoteMachines.length) {
          setMachines(remoteMachines)
          setSelectedMachineId((previous) => previous ?? remoteMachines[0]?.id ?? null)
        }

        if (remoteUsers.length) {
          setUsers(remoteUsers.map((user) => ({
            id: user.id,
            fullName: user.full_name,
            email: user.email,
            username: user.username ?? user.email,
            password: user.password ?? '',
            role: user.role,
            created_at: user.created_at,
          })))
        }
      })

      fetchRemoteEvents().then((remoteEvents) => {
        if (remoteEvents.length) {
          setMachineEvents(remoteEvents)
        }
      })
    }
  }, [])

  useEffect(() => {
    writeStoredData(STORAGE_KEYS.machines, machines)
    saveMachinesToRemote(machines)
  }, [machines])

  useEffect(() => {
    writeStoredData(STORAGE_KEYS.users, users)
    saveUsersToRemote(users)
  }, [users])

  useEffect(() => {
    writeStoredData(STORAGE_KEYS.events, machineEvents)
    saveMachineEventsToRemote(machineEvents)
  }, [machineEvents])

  const siteCount = useMemo(
    () => new Set(machines.map((machine) => machine.location)).size,
    [machines],
  )

  const selectedMachine = useMemo(
    () => machines.find((machine) => machine.id === selectedMachineId) ?? null,
    [machines, selectedMachineId],
  )

  const selectedMachineJournal = useMemo(
    () =>
      [...machineEvents]
        .filter((entry) => entry.machineId === selectedMachineId)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [machineEvents, selectedMachineId],
  )

  const handleLoginSubmit = (event) => {
    event.preventDefault()

    const username = loginForm.username.trim()
    const password = loginForm.password
    const matchingUser = users.find(
      (user) =>
        user.username.toLowerCase() === username.toLowerCase() && user.password === password,
    )

    if (!matchingUser) {
      setErrorMessage('Invalid username or password.')
      return
    }

    setCurrentUser(matchingUser)
    setErrorMessage('')
    setLoginForm({ username: '', password: '' })
  }

  const handleMachineSubmit = (event) => {
    event.preventDefault()

    const name = machineForm.name.trim()
    const location = machineForm.location.trim()

    if (!name || !location) {
      return
    }

    if (editingMachineId) {
      setMachines((currentMachines) =>
        currentMachines.map((machine) =>
          machine.id === editingMachineId ? { ...machine, name, location } : machine,
        ),
      )
      setEditingMachineId(null)
    } else {
      const newMachine = {
        id: Date.now(),
        name,
        location,
        created_at: new Date().toISOString(),
      }

      setMachines((currentMachines) => [newMachine, ...currentMachines])
      setSelectedMachineId(newMachine.id)
    }

    setMachineForm({ name: '', location: '' })
  }

  const handleUserSubmit = (event) => {
    event.preventDefault()

    const fullName = userForm.fullName.trim()
    const email = userForm.email.trim()
    const username = userForm.username.trim()
    const password = userForm.password
    const role = userForm.role.trim()

    if (!fullName || !email || !username || !password || !role) {
      return
    }

    const usernameAlreadyExists = users.some(
      (user) =>
        user.username.toLowerCase() === username.toLowerCase() &&
        user.id !== editingUserId,
    )

    if (usernameAlreadyExists) {
      setErrorMessage('This username is already in use.')
      return
    }

    if (editingUserId) {
      setUsers((currentUsers) =>
        currentUsers.map((user) =>
          user.id === editingUserId
            ? { ...user, fullName, email, username, password, role }
            : user,
        ),
      )
      setEditingUserId(null)
    } else {
      const newUser = {
        id: Date.now(),
        fullName,
        email,
        username,
        password,
        role,
        created_at: new Date().toISOString(),
      }

      setUsers((currentUsers) => [newUser, ...currentUsers])
    }

    setUserForm({ fullName: '', email: '', username: '', password: '', role: 'Operator' })
    setErrorMessage('')
  }

  const handleMachineEntrySubmit = (event) => {
    event.preventDefault()

    if (!selectedMachineId) {
      return
    }

    const startTime = entryForm.startTime.trim()
    const endTime = entryForm.endTime.trim()
    const comments = entryForm.comments.trim()

    if (!isValid24HourTime(startTime) || !isValid24HourTime(endTime) || !comments) {
      return
    }

    const operatingHours = `${startTime} to ${endTime}`

    if (editingEventId) {
      setMachineEvents((currentEntries) =>
        currentEntries.map((entry) =>
          entry.id === editingEventId ? { ...entry, operatingHours, comment: comments } : entry,
        ),
      )
      setEditingEventId(null)
      setEntryForm({ startTime: '', endTime: '', comments: '' })
      return
    }

    const newEntry = {
      id: Date.now(),
      machineId: selectedMachineId,
      userId: currentUser.id,
      userName: currentUser.fullName,
      operatingHours,
      comment: comments,
      createdAt: new Date().toISOString(),
    }

    setMachineEvents((currentEntries) => [newEntry, ...currentEntries])
    setEntryForm({ startTime: '', endTime: '', comments: '' })
  }

  const startEditingEvent = (entry) => {
    const [startTime = '', endTime = ''] = entry.operatingHours.split(' to ')
    setEditingEventId(entry.id)
    setEntryForm({ startTime, endTime, comments: entry.comment })
  }

  const deleteEvent = (id) => {
    setMachineEvents((currentEntries) => currentEntries.filter((entry) => entry.id !== id))
    deleteMachineEventFromRemote(id)

    if (editingEventId === id) {
      setEditingEventId(null)
      setEntryForm({ startTime: '', endTime: '', comments: '' })
    }
  }

  const startEditingMachine = (machine) => {
    setEditingMachineId(machine.id)
    setMachineForm({ name: machine.name, location: machine.location })
  }

  const startEditingUser = (user) => {
    setEditingUserId(user.id)
    setUserForm({
      fullName: user.fullName,
      email: user.email,
      username: user.username,
      password: user.password,
      role: user.role,
    })
  }

  const deleteMachine = (id) => {
    setMachines((currentMachines) => currentMachines.filter((machine) => machine.id !== id))
    setMachineEvents((currentEntries) =>
      currentEntries.filter((entry) => entry.machineId !== id),
    )

    if (selectedMachineId === id) {
      setSelectedMachineId(machines.find((machine) => machine.id !== id)?.id ?? null)
    }

    if (editingMachineId === id) {
      setEditingMachineId(null)
      setMachineForm({ name: '', location: '' })
    }
  }

  const deleteUser = (id) => {
    setUsers((currentUsers) => currentUsers.filter((user) => user.id !== id))

    if (currentUser?.id === id) {
      setCurrentUser(null)
    }

    if (editingUserId === id) {
      setEditingUserId(null)
      setUserForm({ fullName: '', email: '', username: '', password: '', role: 'Operator' })
    }
  }

  const handleExport = () => {
    if (!exportStartDate || !exportEndDate) {
      setErrorMessage('Choose a start date and an end date before exporting.')
      return
    }

    const startDate = parseExportDate(exportStartDate)
    const endDate = parseExportDate(exportEndDate, true)

    if (!startDate || !endDate) {
      setErrorMessage('Use the date format DD/MM/YYYY.')
      return
    }

    if (startDate > endDate) {
      setErrorMessage('The start date must be before or equal to the end date.')
      return
    }

    const machineDetails = new Map(
      machines.map((machine) => [String(machine.id), machine]),
    )
    const rows = machineEvents
      .filter((entry) => {
        const recordedAt = new Date(entry.createdAt)
        return recordedAt >= startDate && recordedAt <= endDate
      })
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt))
      .map((entry) => {
        const machine = machineDetails.get(String(entry.machineId))

        return {
          Machine: machine?.name ?? 'Unknown machine',
          Location: machine?.location ?? '',
          User: entry.userName,
          'Operating Hours': entry.operatingHours,
          Comments: entry.comment,
          'Recorded Date': formatExportDate(entry.createdAt),
        }
      })

    const worksheet = XLSX.utils.json_to_sheet(rows)
    const workbook = XLSX.utils.book_new()
    const fileStartDate = exportStartDate.split('/').reverse().join('-')
    const fileEndDate = exportEndDate.split('/').reverse().join('-')
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Machine Journal')
    XLSX.writeFile(workbook, `machine-journal-${fileStartDate}-to-${fileEndDate}.xlsx`)
    setErrorMessage('')
  }

  const logout = () => {
    setCurrentUser(null)
    setLoginForm({ username: '', password: '' })
    setErrorMessage('')
  }

  const renderMachineJournal = () => (
    <div className="journal-panel">
      <h3>Machine Journal</h3>
      {selectedMachineJournal.length === 0 ? (
        <p className="empty-state">No activity recorded yet for this machine.</p>
      ) : (
        <div className="journal-list">
          {selectedMachineJournal.map((entry) => (
            <article key={entry.id} className="journal-item">
              <div className="journal-header">
                <strong>{entry.userName}</strong>
                <span>{formatJournalDate(entry.createdAt)}</span>
              </div>
              {editingEventId === entry.id ? (
                <form className="entity-form journal-edit-form" onSubmit={handleMachineEntrySubmit}>
                  <label>
                    Shift Start
                    <input
                      aria-label="Shift Start"
                      type="text"
                      inputMode="numeric"
                      placeholder="HH:MM"
                      maxLength="5"
                      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                      value={entryForm.startTime}
                      onChange={(event) =>
                        setEntryForm((current) => ({ ...current, startTime: event.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Shift End
                    <input
                      aria-label="Shift End"
                      type="text"
                      inputMode="numeric"
                      placeholder="HH:MM"
                      maxLength="5"
                      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                      value={entryForm.endTime}
                      onChange={(event) =>
                        setEntryForm((current) => ({ ...current, endTime: event.target.value }))
                      }
                    />
                  </label>
                  <label>
                    Comments
                    <textarea
                      aria-label="Comments"
                      lang="fr"
                      spellCheck={true}
                      rows="3"
                      value={entryForm.comments}
                      onChange={(event) =>
                        setEntryForm((current) => ({ ...current, comments: event.target.value }))
                      }
                    />
                  </label>
                  <div className="action-buttons">
                    <button type="submit">Save Changes</button>
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => {
                        setEditingEventId(null)
                        setEntryForm({ startTime: '', endTime: '', comments: '' })
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <p className="journal-hours">Operating Hours: {entry.operatingHours}</p>
                  <p>{entry.comment}</p>
                  <div className="journal-actions action-buttons">
                    <button type="button" onClick={() => startEditingEvent(entry)}>
                      Edit Journal Entry
                    </button>
                    <button
                      type="button"
                      className="danger-button"
                      onClick={() => deleteEvent(entry.id)}
                    >
                      Delete Journal Entry
                    </button>
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  )

  if (!currentUser) {
    return (
      <div className="app-shell">
        <section className="auth-screen">
          <div className="auth-card">
            <p className="eyebrow">Machines Manager</p>
            <h1>Login</h1>
            <form className="login-form" onSubmit={handleLoginSubmit}>
              <label>
                Username
                <input
                  aria-label="Username"
                  type="text"
                  value={loginForm.username}
                  onChange={(event) =>
                    setLoginForm((current) => ({
                      ...current,
                      username: event.target.value,
                    }))
                  }
                />
              </label>

              <label>
                Password
                <input
                  aria-label="Password"
                  type="password"
                  value={loginForm.password}
                  onChange={(event) =>
                    setLoginForm((current) => ({
                      ...current,
                      password: event.target.value,
                    }))
                  }
                />
              </label>

              <button type="submit">Login</button>
              {errorMessage ? <p className="error-text">{errorMessage}</p> : null}
            </form>
          </div>
        </section>
      </div>
    )
  }

  if (currentUser.role === 'Administrator') {
    return (
      <div className="app-shell">
        <main className="dashboard">
          <header className="dashboard-header">
            <div>
              <p className="eyebrow">Welcome back</p>
              <h1>Admin Dashboard</h1>
            </div>
            <div className="header-actions">
              <span className="status-indicator">{databaseStatus}</span>
              <button type="button" className="logout-button" onClick={logout}>
                Logout
              </button>
            </div>
          </header>

          <section className="summary-grid">
            <article className="summary-card">
              <span>Total Machines</span>
              <strong>{machines.length}</strong>
            </article>
            <article className="summary-card">
              <span>Active Users</span>
              <strong>{users.length}</strong>
            </article>
            <article className="summary-card">
              <span>Sites Covered</span>
              <strong>{siteCount}</strong>
            </article>
          </section>

          <section className="panel export-panel">
            <div>
              <h2>Export Machine Journal</h2>
              <p className="panel-description">Choose a date range to download the recorded data in Excel format.</p>
            </div>
            <div className="export-controls">
              <label>
                Start Date
                <input
                  aria-label="Export Start Date"
                  type="text"
                  inputMode="numeric"
                  placeholder="DD/MM/YYYY"
                  maxLength="10"
                  pattern="\d{2}/\d{2}/\d{4}"
                  value={exportStartDate}
                  onChange={(event) => setExportStartDate(event.target.value)}
                />
              </label>
              <label>
                End Date
                <input
                  aria-label="Export End Date"
                  type="text"
                  inputMode="numeric"
                  placeholder="DD/MM/YYYY"
                  maxLength="10"
                  pattern="\d{2}/\d{2}/\d{4}"
                  value={exportEndDate}
                  onChange={(event) => setExportEndDate(event.target.value)}
                />
              </label>
              <button type="button" onClick={handleExport}>Export to Excel</button>
            </div>
            {errorMessage ? <p className="error-text export-error">{errorMessage}</p> : null}
          </section>

          <div className="content-grid admin-grid">
            <section className="panel">
              <h2>Machines</h2>
              <form className="entity-form" onSubmit={handleMachineSubmit}>
                <label>
                  Machine Name
                  <input
                    aria-label="Machine Name"
                    type="text"
                    value={machineForm.name}
                    onChange={(event) =>
                      setMachineForm((current) => ({ ...current, name: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Location
                  <input
                    aria-label="Location"
                    type="text"
                    value={machineForm.location}
                    onChange={(event) =>
                      setMachineForm((current) => ({ ...current, location: event.target.value }))
                    }
                  />
                </label>

                <button type="submit">{editingMachineId ? 'Save Machine' : 'Add Machine'}</button>
                {editingMachineId ? (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setEditingMachineId(null)
                      setMachineForm({ name: '', location: '' })
                    }}
                  >
                    Cancel
                  </button>
                ) : null}
              </form>

              <div className="machine-list">
                {machines.map((machine) => (
                  <button
                    key={machine.id}
                    type="button"
                    className={`machine-list-item ${selectedMachineId === machine.id ? 'selected' : ''}`}
                    onClick={() => setSelectedMachineId(machine.id)}
                  >
                    <span>{machine.name}</span>
                    <small>{machine.location}</small>
                  </button>
                ))}
              </div>

              {selectedMachine ? (
                <div className="selected-machine-actions">
                  <button type="button" onClick={() => startEditingMachine(selectedMachine)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="danger-button"
                    onClick={() => deleteMachine(selectedMachine.id)}
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </section>

            <section className="panel">
              <h2>Users</h2>
              <form className="entity-form" onSubmit={handleUserSubmit}>
                <label>
                  Full Name
                  <input
                    aria-label="Full Name"
                    type="text"
                    value={userForm.fullName}
                    onChange={(event) =>
                      setUserForm((current) => ({ ...current, fullName: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Email
                  <input
                    aria-label="Email"
                    type="email"
                    value={userForm.email}
                    onChange={(event) =>
                      setUserForm((current) => ({ ...current, email: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Username
                  <input
                    aria-label="Username"
                    type="text"
                    value={userForm.username}
                    onChange={(event) =>
                      setUserForm((current) => ({ ...current, username: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Password
                  <input
                    aria-label="Password"
                    type="password"
                    value={userForm.password}
                    onChange={(event) =>
                      setUserForm((current) => ({ ...current, password: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Role
                  <select
                    aria-label="Role"
                    value={userForm.role}
                    onChange={(event) =>
                      setUserForm((current) => ({ ...current, role: event.target.value }))
                    }
                  >
                    <option value="Operator">Operator</option>
                    <option value="Technician">Technician</option>
                    <option value="Supervisor">Supervisor</option>
                    <option value="Administrator">Administrator</option>
                  </select>
                </label>

                <button type="submit">{editingUserId ? 'Save User' : 'Add User'}</button>
                {editingUserId ? (
                  <button
                    type="button"
                    className="secondary-button"
                    onClick={() => {
                      setEditingUserId(null)
                      setUserForm({ fullName: '', email: '', username: '', password: '', role: 'Operator' })
                    }}
                  >
                    Cancel
                  </button>
                ) : null}
              </form>

              <div className="user-list">
                {users.map((user) => (
                  <div key={user.id} className="entity-item user-item">
                    <div>
                      <strong>{user.fullName}</strong>
                      <span>{user.email}</span>
                    </div>
                    <div className="user-actions">
                      <span className="role-pill">{user.role}</span>
                      <div className="action-buttons">
                        <button type="button" onClick={() => startEditingUser(user)}>
                          Edit
                        </button>
                        <button type="button" className="danger-button" onClick={() => deleteUser(user.id)}>
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {selectedMachine ? (
            <div className="detail-journal-wrapper"> {renderMachineJournal()} </div>
          ) : null}
        </main>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <main className="dashboard user-dashboard">
        <header className="dashboard-header">
          <div>
            <p className="eyebrow">Operator access</p>
            <h1>User Dashboard</h1>
          </div>
          <button type="button" className="logout-button" onClick={logout}>
            Logout
          </button>
        </header>

        <div className="user-layout">
          <aside className="machine-sidebar panel">
            <h2>Machines</h2>
            <div className="machine-list vertical-list">
              {machines.map((machine) => (
                <button
                  key={machine.id}
                  type="button"
                  className={`machine-list-item ${selectedMachineId === machine.id ? 'selected' : ''}`}
                  onClick={() => setSelectedMachineId(machine.id)}
                >
                  <span>{machine.name}</span>
                  <small>{machine.location}</small>
                </button>
              ))}
            </div>
          </aside>

          <section className="panel detail-panel">
            {selectedMachine ? (
              <>
                <h2>{selectedMachine.name}</h2>
                <p className="location-line">Location: {selectedMachine.location}</p>
                <form className="entity-form" onSubmit={handleMachineEntrySubmit}>
                  <label>
                    Shift Start
                    <input
                      aria-label="Shift Start"
                      type="text"
                      inputMode="numeric"
                      placeholder="HH:MM"
                      maxLength="5"
                      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                      value={entryForm.startTime}
                      onChange={(event) =>
                        setEntryForm((current) => ({ ...current, startTime: event.target.value }))
                      }
                    />
                  </label>

                  <label>
                    Shift End
                    <input
                      aria-label="Shift End"
                      type="text"
                      inputMode="numeric"
                      placeholder="HH:MM"
                      maxLength="5"
                      pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
                      value={entryForm.endTime}
                      onChange={(event) =>
                        setEntryForm((current) => ({ ...current, endTime: event.target.value }))
                      }
                    />
                  </label>

                  <label>
                    Comments
                    <textarea
                      aria-label="Comments"
                      lang="fr"
                      spellCheck={true}
                      rows="4"
                      value={entryForm.comments}
                      onChange={(event) =>
                        setEntryForm((current) => ({ ...current, comments: event.target.value }))
                      }
                    />
                  </label>

                  <button type="submit">Save Entry</button>
                </form>

                {renderMachineJournal()}
              </>
            ) : (
              <p className="empty-state">Select a machine to view its journal.</p>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

export default App
