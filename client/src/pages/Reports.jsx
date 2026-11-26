import { useEffect, useRef, useState, useCallback } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileBarChart2,
  FileText,
  Filter,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Plus,
  Search,
  Send,
  User,
  X,
  XCircle,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { districtData, sampleIncidents } from '../data/sampleIncidents'
import { API_URL, api } from '../services/api'
import { useAuth } from '../context/AuthContext'

// ─── constants ────────────────────────────────────────────────────────────────
const PAGE_SIZE = 10

// ─── helpers ──────────────────────────────────────────────────────────────────
function fmtDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

function fmtDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function reportStatusClass(status) {
  if (!status) return ''
  const s = String(status).toLowerCase().replace(/\s+/g, '-')
  return `status-badge status-${s}`
}

function ReportStatusBadge({ status }) {
  if (!status) return <span className="status-badge status-detected">Submitted</span>
  return <span className={reportStatusClass(status)}>{status}</span>
}

// Skeleton row for loading state
function SkeletonRow({ cols = 6 }) {
  return (
    <tr className="rpt-skeleton-row">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i}><span className="rpt-skeleton" /></td>
      ))}
    </tr>
  )
}

// ─── stat card ────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, accent, loading }) {
  return (
    <div className="stat-card rpt-stat-card">
      <div className={`rpt-stat-icon ${accent}`}>
        <Icon size={16} />
      </div>
      <div className="rpt-stat-body">
        <span className="rpt-stat-label">{label}</span>
        {loading
          ? <span className="rpt-skeleton rpt-skeleton-num" />
          : <strong className="rpt-stat-value">{value ?? '—'}</strong>}
      </div>
    </div>
  )
}

// ─── submit / edit modal ──────────────────────────────────────────────────────
function ReportModal({ open, onClose, incidents, onSaved, editTarget }) {
  const [form, setForm] = useState({ incidentId: '', summary: '', findings: '' })
  const [images, setImages] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const backdropRef = useRef(null)

  // Pre-fill when editing
  useEffect(() => {
    if (editTarget) {
      setForm({ incidentId: editTarget.incidentId || '', summary: editTarget.summary || '', findings: editTarget.findings || '' })
    } else {
      setForm({ incidentId: '', summary: '', findings: '' })
    }
    setImages([])
    setError('')
  }, [editTarget, open])

  // Escape key
  useEffect(() => {
    if (!open) return
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open) return null

  async function handleSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      let result
      if (editTarget?._id) {
        result = await api(`/reports/${editTarget._id}`, {
          method: 'PUT',
          body: JSON.stringify({ summary: form.summary, findings: form.findings }),
        })
      } else {
        const body = new FormData()
        Object.entries(form).forEach(([k, v]) => body.append(k, v))
        images.forEach(f => body.append('images', f))
        result = await api('/reports', { method: 'POST', body })
      }
      onSaved(result.report || result, 'Report submitted successfully.')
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
      <div className="modal-card rpt-modal-card">
        <div className="modal-header">
          <div>
            <p className="eyebrow">FIELD DOCUMENTATION</p>
            <h2>{editTarget ? 'Edit report' : 'Submit report'}</h2>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>

        {error && (
          <div className="data-caveat" style={{ marginBottom: 10 }}>
            <AlertCircle size={14} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="modal-form">
          <label>
            Incident
            <select
              className="plain-input"
              required
              value={form.incidentId}
              onChange={e => setForm({ ...form, incidentId: e.target.value })}
            >
              <option value="">Select an incident</option>
              {incidents.map(i => (
                <option key={i._id} value={i.incidentId || i._id}>
                  {i.incidentId || i._id} · {i.village ? `${i.village}, ` : ''}{i.district}
                </option>
              ))}
            </select>
          </label>

          <label>
            Summary
            <input
              className="plain-input"
              required
              maxLength={500}
              value={form.summary}
              onChange={e => setForm({ ...form, summary: e.target.value })}
              placeholder="Brief field observation (max 500 chars)"
            />
          </label>

          <label>
            Findings
            <textarea
              className="plain-input"
              rows={5}
              required
              maxLength={10000}
              value={form.findings}
              onChange={e => setForm({ ...form, findings: e.target.value })}
              placeholder="Document investigation progress and observations…"
            />
          </label>

          {!editTarget && (
            <label>
              Supporting images
              <input
                className="plain-input file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={e => setImages(Array.from(e.target.files || []).slice(0, 5))}
              />
              <small className="field-help">Up to 5 JPEG, PNG, or WebP images · 5 MB each.</small>
            </label>
          )}

          {images.length > 0 && (
            <div className="selected-files">
              {images.map(f => <span key={`${f.name}-${f.size}`}>{f.name}</span>)}
            </div>
          )}

          <div className="modal-actions">
            <button type="button" className="outline-btn" onClick={onClose}>Cancel</button>
            <button className="primary-btn" disabled={busy}>
              {busy ? <Loader2 size={14} className="rpt-spin" /> : <Send size={14} />}
              {editTarget ? 'Save changes' : 'Submit report'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ─── detail drawer ────────────────────────────────────────────────────────────
function ReportDrawer({ report, open, onClose, onEdit, onReview, isAdmin }) {
  const navigate = useNavigate()
  const backdropRef = useRef(null)
  const imageBase = API_URL.replace(/\/api$/, '')

  useEffect(() => {
    if (!open) return
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [open, onClose])

  if (!open || !report) return null

  const submitter = report.submittedBy
  const submitterName = submitter?.name || (typeof submitter === 'string' ? submitter : 'Unknown officer')
  const submitterEmail = submitter?.email || null
  const incidentInfo = report.incident || {}

  return (
    <div
      className="inc-drawer-backdrop"
      ref={backdropRef}
      onMouseDown={e => e.target === backdropRef.current && onClose()}
    >
      <aside className="inc-drawer rpt-drawer" role="dialog" aria-label="Report details">
        {/* Header */}
        <div className="inc-drawer-header">
          <div>
            <div className="inc-drawer-title-row">
              <h2>{report.incidentId || 'Report'}</h2>
              <ReportStatusBadge status={report.status || 'Submitted'} />
            </div>
            <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--ink-muted)' }}>
              Submitted {fmtDateTime(report.createdAt)}
            </p>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Close drawer"><X size={18} /></button>
        </div>

        {/* Body */}
        <div className="inc-drawer-body">

          {/* Report info */}
          <section className="inc-detail-section">
            <h3><FileText size={13} /> Report information</h3>
            <div className="inc-detail-kv">
              <div>
                <span>Related incident</span>
                <b>
                  <button
                    className="incident-link"
                    style={{ color: 'var(--accent)', fontWeight: 600, fontSize: 13 }}
                    onClick={() => { onClose(); navigate(`/incidents?q=${encodeURIComponent(report.incidentId || '')}`) }}
                  >
                    {report.incidentId || '—'}
                    <ExternalLink size={11} style={{ marginLeft: 4, verticalAlign: 'middle' }} />
                  </button>
                </b>
              </div>
              <div>
                <span>Date submitted</span>
                <b>{fmtDate(report.createdAt)}</b>
              </div>
            </div>

            {report.summary && (
              <div className="inc-detail-block">
                <span>Summary</span>
                <p style={{ marginTop: 4 }}>{report.summary}</p>
              </div>
            )}

            {report.findings && (
              <div className="inc-detail-block">
                <span>Findings</span>
                <p className="inc-notes-pre" style={{ marginTop: 4 }}>{report.findings}</p>
              </div>
            )}
          </section>

          {/* Incident info (if populated) */}
          {(incidentInfo.district || incidentInfo.village || incidentInfo.status) && (
            <section className="inc-detail-section">
              <h3><MapPin size={13} /> Related incident</h3>
              <div className="inc-detail-kv">
                {incidentInfo.district && (
                  <div>
                    <span>District</span>
                    <b>{incidentInfo.district}</b>
                  </div>
                )}
                {incidentInfo.village && (
                  <div>
                    <span>Village</span>
                    <b>{incidentInfo.village}</b>
                  </div>
                )}
                {incidentInfo.status && (
                  <div>
                    <span>Incident status</span>
                    <b><ReportStatusBadge status={incidentInfo.status} /></b>
                  </div>
                )}
              </div>
            </section>
          )}

          {isAdmin && (
            <section className="inc-detail-section">
              <h3><CheckCircle2 size={13} /> Review decision</h3>
              <div className="inc-detail-block">
                <span>Update report status</span>
                <select
                  className="plain-input"
                  value={report.status || 'Submitted'}
                  onChange={event => onReview(report, event.target.value)}
                >
                  <option value="Submitted" disabled>Submitted</option>
                  <option value="Under Review">Under Review</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                </select>
                {report.reviewNotes && <p className="inc-notes-pre">{report.reviewNotes}</p>}
              </div>
            </section>
          )}

          {/* Officer */}
          <section className="inc-detail-section">
            <h3><User size={13} /> Submitted by</h3>
            <div className="rpt-officer-row">
              <div className="rpt-officer-avatar">
                {submitterName.charAt(0).toUpperCase()}
              </div>
              <div>
                <b style={{ fontSize: 13, color: 'var(--ink-primary)', display: 'block' }}>{submitterName}</b>
                {submitterEmail && <span style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{submitterEmail}</span>}
              </div>
            </div>
          </section>

          {/* Attachments */}
          {report.imageUrls?.length > 0 && (
            <section className="inc-detail-section">
              <h3><ImageIcon size={13} /> Attachments ({report.imageUrls.length})</h3>
              <div className="rpt-attachments">
                {report.imageUrls.map(url => (
                  <a
                    key={url}
                    href={`${imageBase}${url}`}
                    target="_blank"
                    rel="noreferrer"
                    className="rpt-attachment"
                  >
                    <img src={`${imageBase}${url}`} alt="Field attachment" />
                    <div className="rpt-attachment-overlay">
                      <ExternalLink size={14} />
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}

        </div>

        {/* Footer */}
        <div className="inc-drawer-footer">
          {!isAdmin && !['Approved', 'Rejected'].includes(report.status) && (
            <button className="outline-btn" onClick={() => { onClose(); onEdit(report) }}>
              Edit report
            </button>
          )}
          <button
            className="outline-btn"
            onClick={() => navigate(`/incidents?q=${encodeURIComponent(report.incidentId || '')}`)}
          >
            <ExternalLink size={13} />
            View incident
          </button>
        </div>
      </aside>
    </div>
  )
}

// ─── ADMIN DISTRICT TABLE ─────────────────────────────────────────────────────
function DistrictTable({ onExport }) {
  return (
    <div className="panel incidents-panel">
      <div className="rpt-panel-head">
        <div>
          <h3 className="rpt-panel-title">District activity summary</h3>
          <p className="rpt-panel-desc">Sample detections by district · current reporting period</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="sample-label status-badge status-detected">SIMULATED</span>
          <button className="outline-btn" onClick={onExport}>
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>
      <div className="table-scroll">
        <table className="data-table">
          <thead>
            <tr>
              <th>DISTRICT</th>
              <th>TOTAL DETECTIONS</th>
              <th>HIGH SEVERITY</th>
              <th>UNDER INVESTIGATION</th>
              <th>VERIFIED</th>
              <th>RESPONSE RATE</th>
            </tr>
          </thead>
          <tbody>
            {districtData.map(item => (
              <tr key={item.name}>
                <td><b style={{ color: 'var(--ink-primary)', fontSize: 13, fontWeight: 600 }}>{item.name}</b></td>
                <td>{item.incidents}</td>
                <td>{Math.round(item.incidents * 0.28)}</td>
                <td>{Math.round(item.incidents * 0.35)}</td>
                <td>{Math.round(item.incidents * 0.42)}</td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="response-meter">
                      <i style={{ width: `${56 + item.incidents % 35}%` }} />
                    </span>
                    <span style={{ fontSize: 12 }}>{56 + item.incidents % 35}%</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────
export default function Reports() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  // Data
  const [reports, setReports] = useState([])
  const [incidents, setIncidents] = useState(sampleIncidents)
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState('')

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const [page, setPage] = useState(1)

  // UI state
  const [toast, setToast] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [drawerReport, setDrawerReport] = useState(null)

  // Fetch
  const load = useCallback(async () => {
    setLoading(true)
    setFetchError('')
    try {
      const [rRes, iRes] = await Promise.all([
        api('/reports').catch(() => null),
        api('/incidents').catch(() => null),
      ])
      if (rRes) setReports(rRes.reports || rRes)
      if (iRes) setIncidents(iRes.incidents || iRes)
    } catch {
      setFetchError('Could not load reports. Using available data.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  // Toast auto-dismiss
  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(t)
  }, [toast])

  // Reset page on filter change
  useEffect(() => { setPage(1) }, [search, statusFilter, dateFilter])

  // ── derived stats ────────────────────────────────────────────────────────
  const stats = {
    total: reports.length,
    pending: reports.filter(r => !r.status || r.status === 'Pending Review' || r.status === 'Submitted').length,
    approved: reports.filter(r => r.status === 'Approved' || r.status === 'Verified').length,
    rejected: reports.filter(r => r.status === 'Rejected').length,
  }

  // ── filtered list ────────────────────────────────────────────────────────
  const filtered = reports.filter(r => {
    const q = search.toLowerCase()
    const matchSearch = !q || [
      r.incidentId,
      r.summary,
      r.findings,
      r.submittedBy?.name,
      r.submittedBy?.email,
    ].some(v => String(v || '').toLowerCase().includes(q))

    const matchStatus = !statusFilter || (r.status || 'Submitted') === statusFilter
    const matchDate = !dateFilter || (r.createdAt || '').startsWith(dateFilter)

    return matchSearch && matchStatus && matchDate
  })

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  // ── handlers ─────────────────────────────────────────────────────────────
  async function reviewReport(report, status) {
    try {
      const result = await api(`/reports/${report._id}/review`, {
        method: 'PUT',
        body: JSON.stringify({ status, reviewNotes: report.reviewNotes || '' }),
      })
      const updated = { ...report, ...(result.report || {}), status, submittedBy: report.submittedBy, incident: report.incident }
      setReports(current => current.map(item => item._id === report._id ? updated : item))
      setDrawerReport(updated)
      setToast(`Report status updated to ${status}.`)
    } catch (error) {
      setToast(error.message || 'Could not update report status.')
    }
  }

  function openCreate() {
    setEditTarget(null)
    setModalOpen(true)
  }

  function openEdit(report) {
    setEditTarget(report)
    setModalOpen(true)
  }

  function onSaved(report, msg) {
    setReports(prev => {
      const idx = prev.findIndex(r => r._id === report._id)
      if (idx >= 0) {
        const copy = [...prev]; copy[idx] = report; return copy
      }
      return [report, ...prev]
    })
    setToast(msg)
  }

  function exportSummary() {
    const header = 'District,Detections,High severity,Under investigation,Verified'
    const rows = districtData.map(r =>
      `${r.name},${r.incidents},${Math.round(r.incidents * 0.28)},${Math.round(r.incidents * 0.35)},${Math.round(r.incidents * 0.42)}`
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([[header, ...rows].join('\r\n')], { type: 'text/csv' }))
    a.download = 'fieldwatch-district-summary.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  // ── status options ────────────────────────────────────────────────────────
  const statusOptions = [...new Set(reports.map(r => r.status || 'Submitted').filter(Boolean))]

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <section className="page-enter rpt-root">

      {/* ── Page header ── */}
      <div className="page-heading">
        <div>
          <p className="eyebrow">{isAdmin ? 'REGIONAL INTELLIGENCE' : 'FIELD DOCUMENTATION'}</p>
          <h1>{isAdmin ? 'District reports' : 'My reports'}</h1>
          <p className="muted">
            {isAdmin
              ? 'District-level incident activity, response rates, and field investigation reports.'
              : 'Your submitted investigation notes, findings, and field documentation.'}
          </p>
        </div>
        <div className="heading-actions">
          {!loading && (
            <span className="rpt-total-pill">
              <FileBarChart2 size={13} />
              {reports.length} {reports.length === 1 ? 'report' : 'reports'}
            </span>
          )}
          {!isAdmin && (
            <button className="primary-btn" onClick={openCreate}>
              <Plus size={15} />
              Submit report
            </button>
          )}
        </div>
      </div>

      {/* ── Caveat for admin district stats ── */}
      {isAdmin && (
        <div className="data-caveat">
          <FileBarChart2 size={15} />
          <span>District statistics are illustrative and based on simulated sample data — not official administrative counts.</span>
        </div>
      )}

      {/* ── Stat cards ── */}
      <div className="stat-grid rpt-stat-grid">
        <StatCard icon={FileText} label="Total reports" value={stats.total} accent="rpt-accent-blue" loading={loading} />
        <StatCard icon={Clock} label="Pending review" value={stats.pending} accent="rpt-accent-amber" loading={loading} />
        <StatCard icon={CheckCircle2} label="Approved" value={stats.approved} accent="rpt-accent-green" loading={loading} />
        <StatCard icon={XCircle} label="Rejected" value={stats.rejected} accent="rpt-accent-red" loading={loading} />
      </div>

      {/* ── Admin: district table ── */}
      {isAdmin && <DistrictTable onExport={exportSummary} />}

      {/* ── Reports table (all users) ── */}
      <div className="panel incidents-panel">
        {/* Panel head */}
        <div className="rpt-panel-head">
          <div>
            <h3 className="rpt-panel-title">
              {isAdmin ? 'All investigation reports' : 'Investigation reports'}
            </h3>
            <p className="rpt-panel-desc">
              {isAdmin
                ? 'Field submissions from officers across all assigned incidents.'
                : 'Field submissions associated with your assigned incidents.'}
            </p>
          </div>
        </div>

        {/* ── Toolbar ── */}
        <div className="filter-toolbar rpt-toolbar">
          {/* Search */}
          <div className="incident-search">
            <Search size={14} />
            <input
              type="search"
              placeholder="Search reports…"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          {/* Status filter */}
          <div className="map-select">
            <Filter size={13} />
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {statusOptions.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {/* Date filter */}
          <input
            type="date"
            className="rpt-date-input"
            title="Filter by date"
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
          />

          {/* Clear */}
          {(search || statusFilter || dateFilter) && (
            <button
              className="outline-btn"
              onClick={() => { setSearch(''); setStatusFilter(''); setDateFilter('') }}
            >
              <X size={13} />
              Clear
            </button>
          )}

          <span className="map-count" style={{ marginLeft: 'auto' }}>
            <b>{filtered.length}</b> {filtered.length === 1 ? 'result' : 'results'}
          </span>
        </div>

        {/* Error */}
        {fetchError && (
          <div className="data-caveat error-caveat" style={{ margin: '0 16px 10px' }}>
            <AlertCircle size={14} />
            <span>{fetchError}</span>
          </div>
        )}

        {/* Table */}
        <div className="table-scroll">
          <table className="data-table incidents-table">
            <thead>
              <tr>
                <th>INCIDENT</th>
                <th>SUMMARY</th>
                {isAdmin && <th>SUBMITTED BY</th>}
                <th>DATE</th>
                <th>STATUS</th>
                <th style={{ width: 56 }}>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading && Array.from({ length: 5 }).map((_, i) => (
                <SkeletonRow key={i} cols={isAdmin ? 6 : 5} />
              ))}

              {!loading && paginated.length === 0 && (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5}>
                    <div className="empty-reports" style={{ padding: '48px 24px 52px' }}>
                      <div className="empty-report-icon">
                        <FileBarChart2 size={20} />
                      </div>
                      <h3>No reports found</h3>
                      <p>
                        {search || statusFilter || dateFilter
                          ? 'No reports match your current filters. Try clearing them.'
                          : isAdmin
                          ? 'No field investigation reports have been submitted yet.'
                          : 'You have not submitted any investigation reports yet.'}
                      </p>
                      {!isAdmin && !search && !statusFilter && !dateFilter && (
                        <button className="outline-btn" onClick={openCreate}>
                          <Plus size={14} />
                          Submit first report
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}

              {!loading && paginated.map(report => {
                const submitter = report.submittedBy
                const name = submitter?.name || (typeof submitter === 'string' ? submitter : '—')
                return (
                  <tr
                    key={report._id}
                    className="rpt-table-row"
                    onClick={() => setDrawerReport(report)}
                    tabIndex={0}
                    onKeyDown={e => e.key === 'Enter' && setDrawerReport(report)}
                  >
                    <td>
                      <span className="incident-ref">{report.incidentId || '—'}</span>
                    </td>
                    <td className="rpt-summary-cell">
                      <span className="table-place">{report.summary || '—'}</span>
                      {report.imageUrls?.length > 0 && (
                        <span className="table-sub">
                          <ImageIcon size={10} style={{ marginRight: 3, verticalAlign: 'middle' }} />
                          {report.imageUrls.length} attachment{report.imageUrls.length !== 1 ? 's' : ''}
                        </span>
                      )}
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="user-table-name">
                          <div className="user-table-avatar">
                            {name.charAt(0).toUpperCase()}
                          </div>
                          <b style={{ fontSize: 12.5, color: 'var(--ink-primary)', fontWeight: 500 }}>{name}</b>
                        </div>
                      </td>
                    )}
                    <td style={{ color: 'var(--ink-muted)', fontSize: 12 }}>{fmtDate(report.createdAt)}</td>
                    <td><ReportStatusBadge status={report.status || 'Submitted'} /></td>
                    <td onClick={e => e.stopPropagation()}>
                      <div className="manage-actions">
                        <button
                          className="row-action"
                          title="View report"
                          onClick={() => setDrawerReport(report)}
                        >
                          <FileText size={13} />
                        </button>
                        {!isAdmin && (
                          <button
                            className="row-action"
                            title="Edit report"
                            onClick={() => openEdit(report)}
                          >
                            <Filter size={13} />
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
              Showing <b>{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)}</b> of <b>{filtered.length}</b>
            </span>
            <div>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
                <ChevronLeft size={14} />
              </button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Modals & Drawers ── */}
      <ReportModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        incidents={incidents}
        onSaved={onSaved}
        editTarget={editTarget}
      />

      <ReportDrawer
        open={!!drawerReport}
        report={drawerReport}
        onClose={() => setDrawerReport(null)}
        onEdit={openEdit}
        onReview={reviewReport}
        isAdmin={isAdmin}
      />

      {/* Toast */}
      {toast && (
        <div className="toast-message">
          <CheckCircle2 size={15} className="toast-ok-icon" />
          {toast}
          <button onClick={() => setToast('')} aria-label="Dismiss"><X size={14} /></button>
        </div>
      )}
    </section>
  )
}
