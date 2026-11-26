import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import { useEffect, useState } from 'react'
import { api } from './services/api'
import Sidebar from './components/Sidebar'
import Topbar from './components/Topbar'
import ChatBot from './components/ChatBot'

const Login = lazy(() => import('./pages/Login'))
const Signup = lazy(() => import('./pages/Signup'))
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'))
const UserDashboard = lazy(() => import('./pages/UserDashboard'))
const SatelliteMap = lazy(() => import('./pages/SatelliteMap'))
const Incidents = lazy(() => import('./pages/Incidents'))
const Reports = lazy(() => import('./pages/Reports'))
const Profile = lazy(() => import('./pages/Profile'))
const Users = lazy(() => import('./pages/Users'))

function Loading() {
  return (
    <div className="loading-view">
      <span className="spinner" /><span>Loading workspace…</span>
    </div>
  )
}

function Protected({ children, adminOnly = false, userOnly = false }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (adminOnly && user.role !== 'admin') return <Navigate to="/user/dashboard" replace />
  if (userOnly && user.role === 'admin') return <Navigate to="/admin/dashboard" replace />
  return children
}

function Workspace() {
  const { user } = useAuth()
  const location = useLocation()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const dashboardPath = user?.role === 'admin' ? '/admin/dashboard' : '/user/dashboard'

  useEffect(() => {
    setMobileNavOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKeyDown = event => {
      if (event.key === 'Escape') setMobileNavOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mobileNavOpen])

  return (
    <Protected>
      <div className="app-shell">
        <Sidebar mobileOpen={mobileNavOpen} onClose={() => setMobileNavOpen(false)} />
        {mobileNavOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
        )}
        <main className="main-area">
          <Topbar
            menuOpen={mobileNavOpen}
            onMenuToggle={() => setMobileNavOpen(prev => !prev)}
          />
          <div className="page-wrap" key={location.pathname}>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/dashboard" element={<Navigate to={dashboardPath} replace />} />
                <Route path="/admin/dashboard" element={<Protected adminOnly><AdminDashboard /></Protected>} />
                <Route path="/user/dashboard" element={<Protected userOnly><UserDashboard /></Protected>} />
                <Route path="/map" element={<SatelliteMap />} />
                <Route path="/incidents" element={<Incidents />} />
                <Route path="/assignments" element={<Incidents assignedOnly />} />
                <Route path="/reports" element={<Reports />} />
                <Route path="/users" element={<Protected adminOnly><Users /></Protected>} />
                <Route path="/notifications" element={<Notifications />} />
                <Route path="/settings" element={<Profile />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="*" element={<Navigate to={dashboardPath} replace />} />
              </Routes>
            </Suspense>
          </div>
        </main>
        {/* AeroBot AI Chatbot - available on all protected pages */}
        <ChatBot />
      </div>
    </Protected>
  )
}

function Notifications() {
  const [notifications, setNotifications] = useState([])
  const [error, setError] = useState('')
  useEffect(() => {
    api('/notifications')
      .then(result => setNotifications(result.notifications || []))
      .catch(() => {})
  }, [])

  async function markRead(item) {
    try {
      const result = await api(`/notifications/${item._id}/read`, { method: 'PUT' })
      setNotifications(notifications.map(n => n._id === item._id ? result.notification : n))
    } catch (err) { setError(err.message) }
  }

  return (
    <section className="page-enter">
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR UPDATES</p>
          <h1>Notifications</h1>
          <p className="muted">Stay on top of incident activity across your districts.</p>
        </div>
      </div>
      {error && <div className="form-error" role="alert">{error}</div>}
      <div className="panel notification-panel">
        {notifications.length
          ? notifications.map(item => (
            <button
              key={item._id}
              className={`notification-item ${item.readAt ? 'notification-read' : ''}`}
              onClick={() => !item.readAt && markRead(item)}
            >
              <span className={`notice-dot ${item.kind === 'assignment' ? 'orange-dot' : 'green-dot'}`} />
              <div>
                <b>{item.incident?.incidentId ? `${item.incident.incidentId} · ` : ''}
                  {item.kind === 'assignment' ? 'Incident assigned' : item.kind === 'system' ? 'System notification' : 'Incident update'}</b>
                <p>{item.message}</p>
                <small>{new Date(item.createdAt).toLocaleString()} · {item.readAt ? 'Read' : 'Unread · click to mark read'}</small>
              </div>
            </button>
          ))
          : (
            <div className="notification-empty">
              <span className="notice-dot green-dot" />
              <div>
                <b>You're all caught up</b>
                <p>When an incident is assigned to you, the notification will appear here.</p>
              </div>
            </div>
          )
        }
      </div>
    </section>
  )
}

export default function App() {
  const { user } = useAuth()
  const dashboardPath = user?.role === 'admin' ? '/admin/dashboard' : '/user/dashboard'
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/login" element={user ? <Navigate to={dashboardPath} replace /> : <Login />} />
        <Route path="/signup" element={user ? <Navigate to={dashboardPath} replace /> : <Signup />} />
        <Route path="/*" element={<Workspace />} />
      </Routes>
    </Suspense>
  )
}
