import { useEffect, useRef, useState, useCallback } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Filter,
  Loader2,
  Pencil,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  UserMinus,
  UserRound,
  Users as UsersIcon,
  X,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'

// ─── helpers ──────────────────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  })
}

function initials(name) {
  if (!name) return '?'
  return name.split(' ').map(s => s[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
}

// Deterministic avatar colour per name (cycles through 5 Apple-toned palettes)
const AVATAR_PALETTES = [
  { bg: 'var(--accent-soft)',  color: 'var(--accent)' },
  { bg: '#fef3c7',             color: '#b45309' },
  { bg: '#d1fae5',             color: '#065f46' },
  { bg: '#ede9fe',             color: '#6d28d9' },
  { bg: '#fce7f3',             color: '#be185d' },
]
function avatarStyle(name) {
  const idx = (name || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0) % AVATAR_PALETTES.length
  return AVATAR_PALETTES[idx]
}

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, loading, palette = 'blue' }) {
  return (
    <div className="stat-card usr-stat-card">
      <div className={`usr-stat-icon usr-icon-${palette}`}><Icon size={16} /></div>
      <div>
        <span className="usr-stat-label">{label}</span>
        {loading
          ? <span className="usr-skeleton usr-skeleton-num" />
          : <strong className="usr-stat-value">{value ?? '—'}</strong>}
      </div>
    </div>
  )
}

// ─── Skeleton row ─────────────────────────────────────────────────────────────
function SkeletonRow() {
  return (
    <tr>
      {[140, 200, 80, 80, 90, 72].map((w, i) => (
        <td key={i} style={{ padding: '14px 14px' }}>
          <span className="usr-skeleton" style={{ width: w }} />
        </td>
      ))}
    </tr>
  )
}

// ─── Role badge ───────────────────────────────────────────────────────────────
function RoleBadge({ role }) {
  if (role === 'admin') {
    return (
      <span className="usr-role-badge usr-role-admin">
        <ShieldCheck size={11} /> Admin
      </span>
    )
  }
  return (
    <span className="usr-role-badge usr-role-officer">
      <User size={11} /> Officer
    </span>
  )
}

// ─── Status indicator ─────────────────────────────────────────────────────────
function StatusPill({ active }) {
  return active === false
    ? <span className="user-inactive"><i /> Inactive</span>
    : <span className="user-active"><i /> Active</span>
}

// ─── Edit modal ───────────────────────────────────────────────────────────────
function EditModal({ open, user, onClose, onSaved, currentUserId }) {
  const [form, setForm] = useState({ name: '', phone: '', role: 'user' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const backdropRef = useRef(null)

  useEffect(() => {
    if (user) setForm({ name: user.name || '', phone: user.phone || '', role: user.role || 'user' })
    setError('')
  }, [user, open])

  useEffect(() => {
    if (!open) return
    const h = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])

  if (!open || !user) return null

  const isSelf = user._id === currentUserId

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const payload = { name: form.name, phone: form.phone }
      if (!isSelf) payload.role = form.role       // cannot change own role
      const result = await api(`/users/${user._id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      })
      onSaved(result.user || result, 'User updated successfully.')
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      ref={backdropRef}
      onMouseDown={e => e.target === backdropRef.current && onClose()}
    >
      <div className="modal-card usr-modal-card">
        <div className="modal-header">
          <div>
            <p className="eyebrow">USER MANAGEMENT</p>
            <h2>Edit user</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        {/* User chip */}
        <div className="usr-modal-user-chip">
          <span className="usr-avatar-lg" style={avatarStyle(user.name)}>
            {initials(user.name)}
          </span>
          <div>
            <b style={{ fontSize: 13.5, color: 'var(--ink-primary)' }}>{user.name}</b>
            <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-muted)', marginTop: 1 }}>{user.email}</span>
          </div>
        </div>

        {error && (
          <div className="data-caveat" style={{ marginBottom: 10 }}>
            <AlertCircle size={14} /><span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          <label>
            Full name
            <input
              className="plain-input"
              required
              minLength={2}
              maxLength={100}
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Full name"
            />
          </label>

          <label>
            Phone number
            <input
              className="plain-input"
              maxLength={24}
              value={form.phone}
              onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
              placeholder="Mobile number (optional)"
            />
          </label>

          <label>
            Role
            <div className="usr-select-wrap">
              <select
                className="plain-input"
                value={form.role}
                disabled={isSelf}
                onChange={e => setForm(f => ({ ...f, role: e.target.value }))}
              >
                <option value="user">Officer</option>
                <option value="admin">Admin</option>
              </select>
              <ChevronDown size={14} className="usr-select-arrow" />
            </div>
            {isSelf && (
              <small className="field-help">You cannot change your own role.</small>
            )}
          </label>

          <div className="modal-actions">
            <button type="button" className="outline-btn" onClick={onClose}>Cancel</button>
            <button className="primary-btn" disabled={busy}>
              {busy ? <Loader2 size={14} className="rpt-spin" /> : <Pencil size={14} />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── Delete confirm modal ─────────────────────────────────────────────────────
function DeleteModal({ open, user, onClose, onDeleted }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const backdropRef = useRef(null)

  useEffect(() => {
    setError('')
    setBusy(false)
  }, [open])

  useEffect(() => {
    if (!open) return
    const h = e => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])

  if (!open || !user) return null

  async function handleDelete() {
    setBusy(true); setError('')
    try {
      await api(`/users/${user._id}`, { method: 'DELETE' })
      onDeleted(user._id, `${user.name} has been removed.`)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div
      className="modal-backdrop"
      ref={backdropRef}
      onMouseDown={e => e.target === backdropRef.current && onClose()}
    >
      <div className="modal-card inc-confirm-modal">
        <div className="inc-confirm-head">
          <div className="inc-confirm-icon"><Trash2 size={18} /></div>
          <div>
            <h2>Remove user</h2>
            <p>
              <strong>{user.name}</strong> will be permanently removed and their
              assigned incidents will be returned to review. This cannot be undone.
            </p>
          </div>
        </div>

        {error && (
          <div className="data-caveat" style={{ marginBottom: 12 }}>
            <AlertCircle size={14} /><span>{error}</span>
          </div>
        )}

        <div className="modal-actions">
          <button className="outline-btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="inc-confirm-delete-btn" onClick={handleDelete} disabled={busy}>
            {busy ? <Loader2 size={14} className="rpt-spin" style={{ marginRight: 6 }} /> : null}
            Remove user
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
const PAGE_SIZE = 15

export default function Users() {
  const { user: currentUser } = useAuth()

  // Data
  const [users, setUsers]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [fetchErr, setFetchErr] = useState('')

  // Filters
  const [search, setSearch]           = useState('')
  const [roleFilter, setRoleFilter]   = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage]               = useState(1)

  // UI state
  const [editUser, setEditUser]     = useState(null)
  const [deleteUser, setDeleteUser] = useState(null)
  const [toast, setToast]           = useState({ msg: '', ok: true })
  const [togglingId, setTogglingId] = useState(null)

  // Fetch
  const load = useCallback(async () => {
    setLoading(true); setFetchErr('')
    try {
      const res = await api('/users')
      setUsers(res.users || res)
    } catch (err) {
      setFetchErr(
        err.message.includes('token') || err.message.includes('authorized')
          ? 'Access denied — sign in with an administrator account.'
          : err.message,
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast.msg) return
    const t = setTimeout(() => setToast({ msg: '', ok: true }), 4000)
    return () => clearTimeout(t)
  }, [toast])

  // Reset page on filter change
  useEffect(() => { setPage(1) }, [search, roleFilter, statusFilter])

  // ── derived stats ────────────────────────────────────────────────────────
  const stats = {
    total:    users.length,
    admins:   users.filter(u => u.role === 'admin').length,
    officers: users.filter(u => u.role === 'user').length,
    active:   users.filter(u => u.active !== false).length,
    inactive: users.filter(u => u.active === false).length,
  }

  // ── filtered list ────────────────────────────────────────────────────────
  const filtered = users.filter(u => {
    const q = search.toLowerCase()
    const matchSearch = !q || [u.name, u.email, u.phone].some(v =>
      String(v || '').toLowerCase().includes(q),
    )
    const matchRole   = !roleFilter   || u.role === roleFilter
    const matchStatus = !statusFilter ||
      (statusFilter === 'active'   && u.active !== false) ||
      (statusFilter === 'inactive' && u.active === false)
    return matchSearch && matchRole && matchStatus
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated  = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // ── handlers ─────────────────────────────────────────────────────────────
  function onSaved(updated, msg) {
    setUsers(prev => prev.map(u => u._id === updated._id ? updated : u))
    setToast({ msg, ok: true })
  }

  function onDeleted(id, msg) {
    setUsers(prev => prev.filter(u => u._id !== id))
    setToast({ msg, ok: true })
  }

  async function toggleActive(u) {
    setTogglingId(u._id)
    try {
      const result = await api(`/users/${u._id}`, {
        method: 'PUT',
        body: JSON.stringify({ active: u.active === false }),
      })
      const updated = result.user || result
      setUsers(prev => prev.map(x => x._id === updated._id ? updated : x))
      setToast({ msg: `${updated.name} ${updated.active ? 'activated' : 'deactivated'}.`, ok: true })
    } catch (err) {
      setToast({ msg: err.message, ok: false })
    } finally {
      setTogglingId(null)
    }
  }

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <section className="page-enter usr-root">

      {/* ── Page header ── */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">ACCESS CONTROL</p>
          <h1>User management</h1>
          <p className="muted">
            Manage response team accounts, roles and access permissions.
          </p>
        </div>
        {!loading && (
          <div className="users-summary">
            <UsersIcon size={15} />
            {users.length} registered {users.length === 1 ? 'user' : 'users'}
          </div>
        )}
      </div>

      {/* ── Stat cards ── */}
      <div className="stat-grid usr-stat-grid">
        <StatCard icon={UserRound}  label="Total users"   value={stats.total}    loading={loading} palette="blue" />
        <StatCard icon={ShieldCheck} label="Admins"       value={stats.admins}   loading={loading} palette="violet" />
        <StatCard icon={UserCheck}  label="Officers"      value={stats.officers} loading={loading} palette="green" />
        <StatCard icon={UserMinus}  label="Inactive"      value={stats.inactive} loading={loading} palette="red" />
      </div>

      {/* ── Users panel ── */}
      <div className="panel incidents-panel users-panel">

        {/* Panel head */}
        <div className="rpt-panel-head">
          <div>
            <h3 className="rpt-panel-title">Registered accounts</h3>
            <p className="rpt-panel-desc">All response team members with system access.</p>
          </div>
        </div>

        {/* ── Toolbar ── */}
        <div className="filter-toolbar usr-toolbar">
          {/* Search */}
          <div className="incident-search">
            <Search size={14} />
            <input
              type="search"
              placeholder="Search by name, email or phone…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {/* Role filter */}
          <div className="map-select">
            <Filter size={13} />
            <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="user">Officer</option>
            </select>
          </div>

          {/* Status filter */}
          <div className="map-select">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* Clear */}
          {(search || roleFilter || statusFilter) && (
            <button
              className="outline-btn"
              onClick={() => { setSearch(''); setRoleFilter(''); setStatusFilter('') }}
            >
              <X size={13} /> Clear
            </button>
          )}

          <span className="map-count" style={{ marginLeft: 'auto' }}>
            <b>{filtered.length}</b> {filtered.length === 1 ? 'user' : 'users'}
          </span>
        </div>

        {/* Error */}
        {fetchErr && (
          <div className="data-caveat error-caveat" style={{ margin: '0 16px 10px' }}>
            <AlertCircle size={14} style={{ display: 'inline' }} />
            <span> {fetchErr}</span>
          </div>
        )}

        {/* Table */}
        <div className="table-scroll">
          <table className="data-table incidents-table">
            <thead>
              <tr>
                <th>USER</th>
                <th>EMAIL</th>
                <th>PHONE</th>
                <th>ROLE</th>
                <th>STATUS</th>
                <th>REGISTERED</th>
                <th style={{ width: 100 }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 6 }).map((_, i) => <SkeletonRow key={i} />)}

              {!loading && paginated.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="usr-empty">
                      <div className="empty-report-icon"><UsersIcon size={20} /></div>
                      <h3>No users found</h3>
                      <p>
                        {search || roleFilter || statusFilter
                          ? 'No accounts match your current filters. Try clearing them.'
                          : fetchErr
                          ? 'User records could not be loaded.'
                          : 'No registered users yet.'}
                      </p>
                    </div>
                  </td>
                </tr>
              )}

              {!loading && paginated.map(u => {
                const isSelf    = u._id === currentUser?._id
                const toggling  = togglingId === u._id
                const avStyle   = avatarStyle(u.name)
                return (
                  <tr key={u._id} className="usr-table-row">
                    {/* Name + avatar */}
                    <td>
                      <div className="user-table-name">
                        <span
                          className="usr-avatar"
                          style={{ background: avStyle.bg, color: avStyle.color }}
                        >
                          {initials(u.name)}
                        </span>
                        <div>
                          <b style={{ fontSize: 13, color: 'var(--ink-primary)', fontWeight: 600 }}>
                            {u.name}
                            {isSelf && <span className="usr-you-tag">You</span>}
                          </b>
                        </div>
                      </div>
                    </td>

                    {/* Email */}
                    <td style={{ color: 'var(--ink-secondary)', fontSize: 12.5 }}>
                      {u.email}
                    </td>

                    {/* Phone */}
                    <td style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
                      {u.phone || <span style={{ color: 'var(--border-strong)' }}>—</span>}
                    </td>

                    {/* Role */}
                    <td><RoleBadge role={u.role} /></td>

                    {/* Status */}
                    <td><StatusPill active={u.active} /></td>

                    {/* Registered */}
                    <td style={{ color: 'var(--ink-muted)', fontSize: 12 }}>
                      {fmtDate(u.createdAt)}
                    </td>

                    {/* Actions */}
                    <td onClick={e => e.stopPropagation()}>
                      <div className="manage-actions">
                        {/* Edit */}
                        <button
                          className="row-action"
                          title="Edit user"
                          onClick={() => setEditUser(u)}
                        >
                          <Pencil size={13} />
                        </button>

                        {/* Toggle active */}
                        {!isSelf && (
                          <button
                            className={`row-action usr-toggle-btn ${u.active === false ? 'usr-activate' : 'usr-deactivate'}`}
                            title={u.active === false ? 'Activate account' : 'Deactivate account'}
                            disabled={toggling}
                            onClick={() => toggleActive(u)}
                          >
                            {toggling
                              ? <Loader2 size={13} className="rpt-spin" />
                              : u.active === false
                              ? <UserCheck size={13} />
                              : <UserMinus size={13} />}
                          </button>
                        )}

                        {/* Delete */}
                        {!isSelf && (
                          <button
                            className="row-action delete-action"
                            title="Remove user"
                            onClick={() => setDeleteUser(u)}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && filtered.length > PAGE_SIZE && (
          <div className="pagination">
            <span>
              Showing{' '}
              <b>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)}</b>
              {' '}of <b>{filtered.length}</b>
            </span>
            <div>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                ←
              </button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modals ── */}
      <EditModal
        open={!!editUser}
        user={editUser}
        onClose={() => setEditUser(null)}
        onSaved={onSaved}
        currentUserId={currentUser?._id}
      />

      <DeleteModal
        open={!!deleteUser}
        user={deleteUser}
        onClose={() => setDeleteUser(null)}
        onDeleted={onDeleted}
      />

      {/* ── Toast ── */}
      {toast.msg && (
        <div className={`toast-message ${toast.ok ? '' : 'toast-error'}`}>
          {toast.ok
            ? <CheckCircle2 size={15} className="toast-ok-icon" />
            : <AlertCircle size={15} style={{ color: '#fca5a5', flexShrink: 0 }} />}
          {toast.msg}
          <button onClick={() => setToast({ msg: '', ok: true })} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      )}
    </section>
  )
}
