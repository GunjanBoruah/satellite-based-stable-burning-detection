import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Inbox,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Satellite,
  Search,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react'
import StatusBadge from '../components/StatusBadge'
import { sampleIncidents } from '../data/sampleIncidents'
import { api, API_URL } from '../services/api'
import { useAuth } from '../context/AuthContext'

const ALL_STATUSES = [
  'Detected',
  'Pending Review',
  'Assigned',
  'Under Investigation',
  'Verified',
  'False Alarm',
  'Resolved',
]

const OFFICER_STATUSES = ['Under Investigation', 'Verified', 'False Alarm', 'Resolved']

const DATE_RANGES = [
  { value: 'all', label: 'All dates', days: null },
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
]

const PAGE_SIZE = 10

const EMPTY_FORM = {
  district: '',
  village: '',
  state: 'Punjab',
  latitude: '',
  longitude: '',
  severity: 'Medium',
  description: '',
}

const csvValue = value => `"${String(value ?? '').replaceAll('"', '""')}"`

function exportCsv(items) {
  const columns = [
    'incidentId',
    'latitude',
    'longitude',
    'state',
    'district',
    'village',
    'detectionDate',
    'confidenceScore',
    'severity',
    'satelliteSource',
    'description',
    'assignedOfficer',
    'status',
  ]
  const content = [
    columns.join(','),
    ...items.map(item => columns.map(key => csvValue(item[key])).join(',')),
  ].join('\r\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  link.download = 'fieldwatch-incidents.csv'
  link.click()
  URL.revokeObjectURL(link.href)
}

function formatDateTime(value) {
  if (!value) return '—'
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed)
}

function statusClassKey(status) {
  return String(status || 'detected').toLowerCase().replaceAll(' ', '-')
}

export default function Incidents({ assignedOnly = false }) {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const admin = user?.role === 'admin'

  // Filters & pagination
  const [search, setSearch] = useState(() => searchParams.get('q') || '')
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('q') || '')
  const [statusFilter, setStatusFilter] = useState('All')
  const [districtFilter, setDistrictFilter] = useState('All')
  const [dateRange, setDateRange] = useState('all')
  const [page, setPage] = useState(1)

  // Data & async states
  const [items, setItems] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [knownDistricts, setKnownDistricts] = useState([])
  const [officers, setOfficers] = useState([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [apiError, setApiError] = useState('')
  const [apiReady, setApiReady] = useState(false)

  // Feedback & busy states
  const [toast, setToast] = useState({ type: 'success', text: '' })
  const [busyRowId, setBusyRowId] = useState(null)

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [formSaving, setFormSaving] = useState(false)

  // Detail drawer
  const [detail, setDetail] = useState(null)
  const [detailReports, setDetailReports] = useState([])
  const [detailLoading, setDetailLoading] = useState(false)

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  const requestCounter = useRef(0)

  const showToast = useCallback((text, type = 'success') => {
    setToast({ type, text })
    window.setTimeout(() => {
      setToast(current => (current.text === text ? { type: 'success', text: '' } : current))
    }, 4000)
  }, [])

  // Sync URL ?q= parameter from topbar search
  useEffect(() => {
    const query = searchParams.get('q')
    if (query !== null && query !== search) {
      setSearch(query)
      setDebouncedSearch(query)
      setPage(1)
    }
  }, [searchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  // Debounce search input before hitting backend
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 220)
    return () => window.clearTimeout(timer)
  }, [search])

  // Load distinct districts once for the dropdown so selecting one doesn't hide others
  useEffect(() => {
    const scopeParam = assignedOnly ? '?assignedTo=me&limit=100' : '?limit=100'
    api(`/incidents${scopeParam}`)
      .then(result => {
        const list = Array.isArray(result) ? result : result.incidents || []
        const unique = [...new Set(list.map(i => i.district).filter(Boolean))].sort()
        setKnownDistricts(unique)
      })
      .catch(() => {
        const unique = [...new Set(sampleIncidents.map(i => i.district).filter(Boolean))].sort()
        setKnownDistricts(unique)
      })
  }, [assignedOnly])

  // Load active officers for Admin assignment
  useEffect(() => {
    if (!admin) return
    api('/users')
      .then(result => {
        const list = result.users || result || []
        setOfficers(list.filter(person => person.role === 'user' && person.active !== false))
      })
      .catch(() => {})
  }, [admin])

  const loadIncidents = useCallback(
    async ({ isRefresh = false } = {}) => {
      const requestId = ++requestCounter.current
      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setApiError('')

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
        })
        if (assignedOnly) params.set('assignedTo', 'me')
        if (debouncedSearch.trim()) params.set('search', debouncedSearch.trim())
        if (statusFilter !== 'All') params.set('status', statusFilter)
        if (districtFilter !== 'All') params.set('district', districtFilter)

        const selectedRange = DATE_RANGES.find(r => r.value === dateRange)
        if (selectedRange?.days) {
          params.set('from', new Date(Date.now() - selectedRange.days * 86400000).toISOString())
        }

        const result = await api(`/incidents?${params.toString()}`)
        if (requestId !== requestCounter.current) return

        const list = Array.isArray(result) ? result : result.incidents || []
        const total = typeof result?.total === 'number' ? result.total : list.length
        const pages = typeof result?.pages === 'number' ? Math.max(1, result.pages) : 1

        setItems(list)
        setTotalCount(total)
        setTotalPages(pages)
        setApiReady(true)
        if (page > pages) {
          setPage(pages)
        }

        // Merge any newly encountered districts
        const foundDistricts = list.map(i => i.district).filter(Boolean)
        if (foundDistricts.length) {
          setKnownDistricts(prev => [...new Set([...prev, ...foundDistricts])].sort())
        }

        if (isRefresh) {
          showToast('Incidents synchronized with server.')
        }
      } catch (error) {
        if (requestId !== requestCounter.current) return

        setApiReady(false)
        setApiError(error?.message || 'Unable to connect to the incident API.')

        // Filter simulated demonstration records locally as explicit fallback
        const q = debouncedSearch.trim().toLowerCase()
        const selectedRange = DATE_RANGES.find(r => r.value === dateRange)
        const cutoff = selectedRange?.days ? Date.now() - selectedRange.days * 86400000 : null

        const filteredSamples = sampleIncidents.filter(item => {
          if (assignedOnly && item.assignedOfficer !== user?.name && item.assignedTo !== user?._id) {
            return false
          }
          if (q && !`${item.incidentId} ${item.village} ${item.district}`.toLowerCase().includes(q)) {
            return false
          }
          if (statusFilter !== 'All' && item.status !== statusFilter) return false
          if (districtFilter !== 'All' && item.district !== districtFilter) return false
          if (cutoff) {
            const ts = Date.parse(item.detectionDate || '')
            if (Number.isNaN(ts) || ts < cutoff) return false
          }
          return true
        })

        const pages = Math.max(1, Math.ceil(filteredSamples.length / PAGE_SIZE))
        const safePage = Math.min(page, pages)
        setItems(filteredSamples.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE))
        setTotalCount(filteredSamples.length)
        setTotalPages(pages)
      } finally {
        if (requestId === requestCounter.current) {
          setLoading(false)
          setRefreshing(false)
        }
      }
    },
    [
      assignedOnly,
      dateRange,
      debouncedSearch,
      districtFilter,
      page,
      showToast,
      statusFilter,
      user?._id,
      user?.name,
    ]
  )

  useEffect(() => {
    loadIncidents()
  }, [loadIncidents])

  // Escape key closes open overlays
  useEffect(() => {
    function onKeyDown(event) {
      if (event.key !== 'Escape') return
      if (deleteTarget && !deleting) {
        setDeleteTarget(null)
        return
      }
      if (formOpen && !formSaving) {
        setFormOpen(false)
        return
      }
      if (detail) {
        setDetail(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [deleteTarget, deleting, detail, formOpen, formSaving])

  // Load full incident dossier & related reports when detail drawer opens
  async function openDetail(item) {
    setDetail(item)
    setDetailReports([])
    if (!apiReady || !item?._id) return

    setDetailLoading(true)
    try {
      const [incidentRes, reportsRes] = await Promise.allSettled([
        api(`/incidents/${item._id}`),
        api('/reports'),
      ])
      if (incidentRes.status === 'fulfilled' && incidentRes.value?.incident) {
        setDetail(incidentRes.value.incident)
      }
      if (reportsRes.status === 'fulfilled') {
        const allReports = reportsRes.value?.reports || reportsRes.value || []
        const matching = allReports.filter(
          report =>
            report.incidentId === item.incidentId ||
            report.incident?._id === item._id ||
            report.incident === item._id
        )
        setDetailReports(matching)
      }
    } finally {
      setDetailLoading(false)
    }
  }

  function clearFilters() {
    setSearch('')
    setDebouncedSearch('')
    setStatusFilter('All')
    setDistrictFilter('All')
    setDateRange('all')
    setPage(1)
    if (searchParams.has('q')) {
      setSearchParams({})
    }
  }

  const hasActiveFilters = Boolean(
    search.trim() || statusFilter !== 'All' || districtFilter !== 'All' || dateRange !== 'all'
  )

  function openCreate() {
    setEditing(null)
    setForm(EMPTY_FORM)
    setFormError('')
    setFormOpen(true)
  }

  function openEdit(item) {
    setEditing(item)
    setForm({
      district: item.district || '',
      village: item.village || '',
      state: item.state || 'Punjab',
      latitude: item.latitude ?? '',
      longitude: item.longitude ?? '',
      severity: item.severity || 'Medium',
      description: item.description || '',
    })
    setFormError('')
    setFormOpen(true)
  }

  async function handleFormSubmit(event) {
    event.preventDefault()
    setFormError('')

    const lat = Number(form.latitude)
    const lng = Number(form.longitude)
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setFormError('Latitude must be between -90 and 90.')
      return
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setFormError('Longitude must be between -180 and 180.')
      return
    }

    setFormSaving(true)
    try {
      const payload = {
        district: form.district.trim(),
        village: form.village.trim(),
        state: form.state.trim() || 'Punjab',
        latitude: lat,
        longitude: lng,
        severity: form.severity,
        description: form.description.trim(),
        ...(editing
          ? {}
          : {
              confidenceScore: 70,
              satelliteSource: 'Officer report',
              status: 'Pending Review',
            }),
      }

      const result = await api(editing ? `/incidents/${editing._id}` : '/incidents', {
        method: editing ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })

      const saved = result.incident || result
      if (editing) {
        setItems(prev => prev.map(row => (row._id === editing._id ? saved : row)))
        if (detail?._id === editing._id) setDetail(saved)
        showToast(`Incident ${saved.incidentId || saved._id} updated.`)
      } else {
        await loadIncidents()
        showToast(`Incident ${saved.incidentId || saved._id} created.`)
      }
      setFormOpen(false)
    } catch (error) {
      setFormError(
        apiReady
          ? error?.message || 'Unable to save incident.'
          : 'Connect the backend API to create or edit incidents.'
      )
    } finally {
      setFormSaving(false)
    }
  }

  async function handleAssign(item, userId) {
    if (!userId) return
    setBusyRowId(item._id)
    try {
      const result = await api(`/incidents/${item._id}/assign`, {
        method: 'POST',
        body: JSON.stringify({ userId }),
      })
      const saved = result.incident || result
      setItems(prev => prev.map(row => (row._id === item._id ? saved : row)))
      if (detail?._id === item._id) setDetail(saved)
      showToast(`${saved.incidentId || item._id} assigned to ${saved.assignedOfficer}.`)
    } catch (error) {
      showToast(error?.message || 'Failed to assign officer.', 'error')
    } finally {
      setBusyRowId(null)
    }
  }

  async function handleStatusChange(item, nextStatus) {
    if (!nextStatus || nextStatus === item.status) return
    setBusyRowId(item._id)
    try {
      const result = await api(`/incidents/${item._id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      })
      const saved = result.incident || { ...item, status: nextStatus }
      setItems(prev => prev.map(row => (row._id === item._id ? saved : row)))
      if (detail?._id === item._id) setDetail(saved)
      showToast(`${saved.incidentId || item._id} marked as ${nextStatus}.`)
    } catch (error) {
      showToast(
        apiReady
          ? error?.message || 'Failed to update status.'
          : 'Connect the backend API to update incident status.',
        'error'
      )
    } finally {
      setBusyRowId(null)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    setDeleteError('')
    try {
      await api(`/incidents/${deleteTarget._id}`, { method: 'DELETE' })
      const deletedId = deleteTarget.incidentId || deleteTarget._id
      if (detail?._id === deleteTarget._id) setDetail(null)
      setDeleteTarget(null)
      await loadIncidents()
      showToast(`Incident ${deletedId} deleted.`)
    } catch (error) {
      setDeleteError(error?.message || 'Unable to delete incident.')
    } finally {
      setDeleting(false)
    }
  }

  const canCreate = admin || !assignedOnly
  const canUpdateRowStatus = item =>
    admin || assignedOnly || item.assignedTo === user?._id || item.assignedTo?._id === user?._id

  const startIndex = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const endIndex = Math.min(page * PAGE_SIZE, totalCount)

  return (
    <section className="page-enter inc-root">
      {/* Page Header */}
      <header className="inc-header">
        <div className="inc-header-copy">
          <p className="eyebrow">{assignedOnly ? 'Response Queue' : 'Incident Register'}</p>
          <div className="inc-title-row">
            <h1>{assignedOnly ? 'Assigned Incidents' : 'Incidents'}</h1>
            <span className="inc-count-pill">
              {loading ? '—' : `${totalCount.toLocaleString()} total`}
            </span>
          </div>
          <p className="muted">
            {assignedOnly
              ? 'Review cases assigned to you, record progress, and update field verification statuses.'
              : 'Monitor, filter, assign, and manage satellite-detected and officer-reported fire incidents.'}
          </p>
        </div>

        <div className="inc-header-actions">
          <button
            type="button"
            className="outline-btn"
            onClick={() => loadIncidents({ isRefresh: true })}
            disabled={loading || refreshing}
            aria-label="Refresh incidents"
          >
            <RefreshCw size={14} strokeWidth={1.75} className={refreshing ? 'spin-icon' : ''} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            className="outline-btn"
            onClick={() => exportCsv(items)}
            disabled={items.length === 0}
          >
            <Download size={14} strokeWidth={1.75} />
            <span>Export CSV</span>
          </button>

          {canCreate && (
            <button type="button" className="primary-btn" onClick={openCreate}>
              <Plus size={15} strokeWidth={2} />
              <span>Add Incident</span>
            </button>
          )}
        </div>
      </header>

      {/* API Error / Demonstration Fallback Banner */}
      {apiError && (
        <div className="dash-notice dash-notice-warn" role="alert">
          <AlertCircle size={15} strokeWidth={1.75} />
          <span>
            <b>Live API unavailable:</b> {apiError} Showing simulated demonstration records in
            read-only mode.
          </span>
          <button
            type="button"
            className="dash-notice-action"
            onClick={() => loadIncidents({ isRefresh: true })}
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Surface Panel */}
      <div className="panel inc-panel">
        {/* Search & Filter Toolbar */}
        <div className="inc-toolbar">
          <div className="inc-search-box">
            <Search size={15} strokeWidth={1.75} />
            <input
              type="search"
              placeholder="Search by ID, village, or district…"
              value={search}
              onChange={event => setSearch(event.target.value)}
              aria-label="Search incidents"
            />
            {search && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={13} strokeWidth={1.75} />
              </button>
            )}
          </div>

          <div className="inc-filter-group">
            <select
              className="inc-filter-select"
              value={statusFilter}
              onChange={event => {
                setStatusFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by status"
            >
              <option value="All">All statuses</option>
              {ALL_STATUSES.map(status => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            <select
              className="inc-filter-select"
              value={districtFilter}
              onChange={event => {
                setDistrictFilter(event.target.value)
                setPage(1)
              }}
              aria-label="Filter by district"
            >
              <option value="All">All districts</option>
              {knownDistricts.map(district => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>

            <div className="inc-date-select-wrap">
              <Calendar size={14} strokeWidth={1.75} />
              <select
                className="inc-date-select"
                value={dateRange}
                onChange={event => {
                  setDateRange(event.target.value)
                  setPage(1)
                }}
                aria-label="Filter by date range"
              >
                {DATE_RANGES.map(range => (
                  <option key={range.value} value={range.value}>
                    {range.label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button type="button" className="inc-clear-btn" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="table-scroll">
          <table className="data-table inc-table">
            <thead>
              <tr>
                <th>INCIDENT ID</th>
                <th>LOCATION</th>
                <th>DISTRICT</th>
                <th>DETECTED</th>
                <th>STATUS</th>
                <th>ASSIGNED OFFICER</th>
                <th className="inc-actions-col">ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {loading
                ? Array.from({ length: 6 }).map((_, index) => (
                    <tr key={index} className="inc-skeleton-row" aria-hidden="true">
                      <td><span className="skeleton-line w-24" /></td>
                      <td><span className="skeleton-line w-28" /></td>
                      <td><span className="skeleton-line w-20" /></td>
                      <td><span className="skeleton-line w-32" /></td>
                      <td><span className="skeleton-line w-24" /></td>
                      <td><span className="skeleton-line w-28" /></td>
                      <td><span className="skeleton-line w-16" /></td>
                    </tr>
                  ))
                : items.map(item => {
                    const rowBusy = busyRowId === item._id
                    const statusAllowed = canUpdateRowStatus(item)
                    const statusOptions = admin
                      ? ALL_STATUSES
                      : [...new Set([item.status, ...OFFICER_STATUSES].filter(Boolean))]

                    return (
                      <tr
                        key={item._id || item.incidentId}
                        className="inc-row"
                        onClick={() => openDetail(item)}
                      >
                        <td>
                          <button
                            type="button"
                            className="incident-ref incident-link"
                            onClick={event => {
                              event.stopPropagation()
                              openDetail(item)
                            }}
                          >
                            {item.incidentId || item._id}
                          </button>
                        </td>

                        <td>
                          <span className="table-place">{item.village || '—'}</span>
                          {item.severity && (
                            <span
                              className={`inc-sev-sub severity-${String(item.severity).toLowerCase()}`}
                            >
                              <i />
                              {item.severity} severity
                            </span>
                          )}
                        </td>

                        <td>
                          <span className="inc-district-cell">{item.district || '—'}</span>
                          <span className="table-sub">{item.state || 'Punjab'}</span>
                        </td>

                        <td className="inc-date-cell">
                          {formatDateTime(item.detectionDate || item.createdAt)}
                        </td>

                        <td
                          onClick={event => event.stopPropagation()}
                        >
                          {statusAllowed ? (
                            <select
                              className={`inc-status-pill-select status-${statusClassKey(item.status)}`}
                              value={item.status || 'Detected'}
                              disabled={rowBusy}
                              onChange={event => handleStatusChange(item, event.target.value)}
                              aria-label={`Status for ${item.incidentId || item._id}`}
                            >
                              {statusOptions.map(status => (
                                <option key={status} value={status}>
                                  {status}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <StatusBadge>{item.status || 'Detected'}</StatusBadge>
                          )}
                        </td>

                        <td onClick={event => event.stopPropagation()}>
                          {admin ? (
                            <select
                              className="inc-officer-select"
                              value={item.assignedTo?._id || item.assignedTo || ''}
                              disabled={rowBusy || !apiReady}
                              onChange={event => handleAssign(item, event.target.value)}
                              aria-label={`Assign officer to ${item.incidentId || item._id}`}
                            >
                              <option value="">
                                {item.assignedOfficer && item.assignedOfficer !== 'Unassigned'
                                  ? item.assignedOfficer
                                  : 'Unassigned'}
                              </option>
                              {officers.map(officer => (
                                <option key={officer._id} value={officer._id}>
                                  {officer.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="inc-officer-text">
                              {item.assignedOfficer || 'Unassigned'}
                            </span>
                          )}
                        </td>

                        <td
                          className="inc-actions-col"
                          onClick={event => event.stopPropagation()}
                        >
                          <div className="inc-row-actions">
                            <button
                              type="button"
                              className="icon-btn"
                              title="View incident details"
                              aria-label={`View ${item.incidentId || item._id}`}
                              onClick={() => openDetail(item)}
                            >
                              <Eye size={15} strokeWidth={1.75} />
                            </button>

                            {admin && (
                              <>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  title="Edit incident"
                                  aria-label={`Edit ${item.incidentId || item._id}`}
                                  onClick={() => openEdit(item)}
                                >
                                  <Pencil size={14} strokeWidth={1.75} />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn delete-action"
                                  title="Delete incident"
                                  aria-label={`Delete ${item.incidentId || item._id}`}
                                  onClick={() => {
                                    setDeleteError('')
                                    setDeleteTarget(item)
                                  }}
                                >
                                  <Trash2 size={14} strokeWidth={1.75} />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
            </tbody>
          </table>

          {!loading && items.length === 0 && (
            <div className="inc-empty-state">
              <div className="inc-empty-icon">
                <Inbox size={22} strokeWidth={1.6} />
              </div>
              <h3>{hasActiveFilters ? 'No matching incidents' : 'No incidents recorded'}</h3>
              <p>
                {hasActiveFilters
                  ? 'Try adjusting your search query, status, district, or date range.'
                  : assignedOnly
                    ? 'Incidents assigned to your account will appear here.'
                    : 'Create a new incident report or check back once detections are ingested.'}
              </p>
              {hasActiveFilters ? (
                <button type="button" className="outline-btn" onClick={clearFilters}>
                  Clear filters
                </button>
              ) : (
                canCreate && (
                  <button type="button" className="primary-btn" onClick={openCreate}>
                    <Plus size={15} strokeWidth={2} />
                    <span>Add Incident</span>
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {/* Pagination */}
        <div className="pagination">
          <span>
            Showing <b>{startIndex}–{endIndex}</b> of <b>{totalCount.toLocaleString()}</b>{' '}
            incident{totalCount === 1 ? '' : 's'}
          </span>
          <div>
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage(prev => Math.max(1, prev - 1))}
            >
              Previous
            </button>
            <span className="inc-page-indicator">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage(prev => Math.min(totalPages, prev + 1))}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Incident Details Slide-Over Drawer */}
      {detail && (
        <div
          className="inc-drawer-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setDetail(null)
          }}
        >
          <aside
            className="inc-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inc-drawer-title"
          >
            <div className="inc-drawer-header">
              <div>
                <p className="eyebrow">Incident Dossier</p>
                <div className="inc-drawer-title-row">
                  <h2 id="inc-drawer-title">{detail.incidentId || detail._id}</h2>
                  <StatusBadge>{detail.status || 'Detected'}</StatusBadge>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setDetail(null)}
                aria-label="Close incident details"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="inc-drawer-body">
              {/* Location Section */}
              <section className="inc-detail-section">
                <h3>
                  <MapPin size={14} strokeWidth={1.75} /> Location
                </h3>
                <div className="inc-detail-kv">
                  <div>
                    <span>Village / Sector</span>
                    <b>{detail.village || '—'}</b>
                  </div>
                  <div>
                    <span>District &amp; State</span>
                    <b>
                      {detail.district || '—'}
                      {detail.state ? `, ${detail.state}` : ''}
                    </b>
                  </div>
                  <div>
                    <span>Coordinates</span>
                    <b>
                      {Number.isFinite(Number(detail.latitude)) &&
                      Number.isFinite(Number(detail.longitude))
                        ? `${Number(detail.latitude).toFixed(5)}°, ${Number(detail.longitude).toFixed(5)}°`
                        : 'Not recorded'}
                    </b>
                  </div>
                  <div>
                    <span>Severity</span>
                    <b>{detail.severity || '—'}</b>
                  </div>
                </div>
              </section>

              {/* Detection & Observation Section */}
              <section className="inc-detail-section">
                <h3>
                  <Satellite size={14} strokeWidth={1.75} /> Detection &amp; Observation
                </h3>
                <div className="inc-detail-kv">
                  <div>
                    <span>Detected At</span>
                    <b>{formatDateTime(detail.detectionDate || detail.createdAt)}</b>
                  </div>
                  <div>
                    <span>Source</span>
                    <b>{detail.satelliteSource || 'Officer report'}</b>
                  </div>
                  <div>
                    <span>Confidence Score</span>
                    <b>
                      {detail.confidenceScore !== undefined && detail.confidenceScore !== null
                        ? `${detail.confidenceScore}%`
                        : '—'}
                    </b>
                  </div>
                  <div>
                    <span>Dataset</span>
                    <b>{detail.isSimulated ? 'Simulated demonstration' : 'Operational record'}</b>
                  </div>
                </div>
                <div className="inc-detail-block">
                  <span>Description</span>
                  <p>{detail.description || 'No description provided.'}</p>
                </div>
              </section>

              {/* Assignment & Workflow Section */}
              <section className="inc-detail-section">
                <h3>
                  <UserCheck size={14} strokeWidth={1.75} /> Assignment &amp; Status
                </h3>
                <div className="inc-detail-controls">
                  <label>
                    <span>Current Status</span>
                    {canUpdateRowStatus(detail) ? (
                      <select
                        className="plain-input"
                        value={detail.status || 'Detected'}
                        disabled={busyRowId === detail._id || !apiReady}
                        onChange={event => handleStatusChange(detail, event.target.value)}
                      >
                        {(admin
                          ? ALL_STATUSES
                          : [...new Set([detail.status, ...OFFICER_STATUSES].filter(Boolean))]
                        ).map(status => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="inc-readonly-field">{detail.status || 'Detected'}</div>
                    )}
                  </label>

                  <label>
                    <span>Assigned Officer</span>
                    {admin ? (
                      <select
                        className="plain-input"
                        value={detail.assignedTo?._id || detail.assignedTo || ''}
                        disabled={busyRowId === detail._id || !apiReady}
                        onChange={event => handleAssign(detail, event.target.value)}
                      >
                        <option value="">
                          {detail.assignedOfficer && detail.assignedOfficer !== 'Unassigned'
                            ? detail.assignedOfficer
                            : 'Unassigned'}
                        </option>
                        {officers.map(officer => (
                          <option key={officer._id} value={officer._id}>
                            {officer.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="inc-readonly-field">
                        {detail.assignedOfficer || 'Unassigned'}
                      </div>
                    )}
                  </label>
                </div>
              </section>

              {/* Reports & Investigation History Section */}
              <section className="inc-detail-section">
                <h3>
                  <FileText size={14} strokeWidth={1.75} /> Investigation History &amp; Reports
                </h3>

                {detail.investigationNotes && (
                  <div className="inc-detail-block">
                    <span>Investigation Notes</span>
                    <p className="inc-notes-pre">{detail.investigationNotes}</p>
                  </div>
                )}

                {detailLoading ? (
                  <p className="inc-muted-note">Loading related field reports…</p>
                ) : detailReports.length > 0 ? (
                  <div className="inc-drawer-reports">
                    {detailReports.map(report => (
                      <article className="inc-drawer-report-card" key={report._id}>
                        <div className="inc-drawer-report-top">
                          <b>{report.summary}</b>
                          <small>{formatDateTime(report.createdAt)}</small>
                        </div>
                        <p>{report.findings}</p>
                        {report.submittedBy?.name && (
                          <span className="inc-report-author">
                            Submitted by {report.submittedBy.name}
                          </span>
                        )}
                        {report.imageUrls?.length > 0 && (
                          <div className="report-image-list">
                            {report.imageUrls.map(url => (
                              <a
                                key={url}
                                href={`${API_URL.replace(/\/api$/, '')}${url}`}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <img
                                  src={`${API_URL.replace(/\/api$/, '')}${url}`}
                                  alt="Field report attachment"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                ) : (
                  !detail.investigationNotes && (
                    <p className="inc-muted-note">
                      No investigation notes or field reports attached to this incident yet.
                    </p>
                  )
                )}
              </section>
            </div>

            {admin && (
              <div className="inc-drawer-footer">
                <button
                  type="button"
                  className="outline-btn"
                  onClick={() => openEdit(detail)}
                >
                  <Pencil size={14} strokeWidth={1.75} />
                  <span>Edit Incident</span>
                </button>
                <button
                  type="button"
                  className="outline-btn inc-danger-btn"
                  onClick={() => {
                    setDeleteError('')
                    setDeleteTarget(detail)
                  }}
                >
                  <Trash2 size={14} strokeWidth={1.75} />
                  <span>Delete</span>
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Create / Edit Incident Modal */}
      {formOpen && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !formSaving) setFormOpen(false)
          }}
        >
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="inc-form-title">
            <div className="modal-header">
              <div>
                <p className="eyebrow">{editing ? 'Edit Record' : 'New Field Report'}</p>
                <h2 id="inc-form-title">
                  {editing ? `Edit ${editing.incidentId || editing._id}` : 'Add Incident'}
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => !formSaving && setFormOpen(false)}
                aria-label="Close modal"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="modal-form">
              <div className="form-two-col">
                <label>
                  District
                  <input
                    className="plain-input"
                    required
                    placeholder="e.g. Patiala"
                    value={form.district}
                    onChange={event => setForm({ ...form, district: event.target.value })}
                  />
                </label>
                <label>
                  Village / Sector
                  <input
                    className="plain-input"
                    required
                    placeholder="e.g. Samana"
                    value={form.village}
                    onChange={event => setForm({ ...form, village: event.target.value })}
                  />
                </label>
              </div>

              <div className="form-two-col">
                <label>
                  Latitude
                  <input
                    className="plain-input"
                    type="number"
                    step="any"
                    min="-90"
                    max="90"
                    required
                    placeholder="30.720"
                    value={form.latitude}
                    onChange={event => setForm({ ...form, latitude: event.target.value })}
                  />
                </label>
                <label>
                  Longitude
                  <input
                    className="plain-input"
                    type="number"
                    step="any"
                    min="-180"
                    max="180"
                    required
                    placeholder="76.780"
                    value={form.longitude}
                    onChange={event => setForm({ ...form, longitude: event.target.value })}
                  />
                </label>
              </div>

              <div className="form-two-col">
                <label>
                  State
                  <input
                    className="plain-input"
                    required
                    value={form.state}
                    onChange={event => setForm({ ...form, state: event.target.value })}
                  />
                </label>
                <label>
                  Severity
                  <select
                    className="plain-input"
                    value={form.severity}
                    onChange={event => setForm({ ...form, severity: event.target.value })}
                  >
                    <option value="High">High</option>
                    <option value="Medium">Medium</option>
                    <option value="Low">Low</option>
                  </select>
                </label>
              </div>

              <label>
                Description
                <textarea
                  className="plain-input"
                  required
                  rows={3}
                  placeholder="Describe observed fire activity or field conditions…"
                  value={form.description}
                  onChange={event => setForm({ ...form, description: event.target.value })}
                />
              </label>

              {formError && (
                <div className="form-error" role="alert">
                  <AlertCircle size={15} />
                  <span>{formError}</span>
                </div>
              )}

              <div className="modal-actions">
                <button
                  type="button"
                  className="outline-btn"
                  disabled={formSaving}
                  onClick={() => setFormOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={formSaving}>
                  {formSaving ? (
                    <span className="spinner" />
                  ) : editing ? (
                    'Save changes'
                  ) : (
                    'Create incident'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget && !deleting) setDeleteTarget(null)
          }}
        >
          <div className="modal-card inc-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="inc-delete-title">
            <div className="inc-confirm-head">
              <div className="inc-confirm-icon">
                <AlertTriangle size={18} strokeWidth={1.75} />
              </div>
              <div>
                <h2 id="inc-delete-title">Delete incident?</h2>
                <p>
                  This will permanently remove{' '}
                  <b>{deleteTarget.incidentId || deleteTarget._id}</b> ({deleteTarget.village},{' '}
                  {deleteTarget.district}). This action cannot be undone.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="form-error" role="alert">
                <AlertCircle size={15} />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="outline-btn"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="inc-confirm-delete-btn"
                disabled={deleting}
                onClick={confirmDelete}
              >
                {deleting ? <span className="spinner" /> : 'Delete incident'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action Feedback Toast */}
      {toast.text && (
        <div
          className={`toast-message ${toast.type === 'error' ? 'toast-error' : ''}`}
          role="status"
        >
          {toast.type === 'error' ? (
            <AlertCircle size={15} />
          ) : (
            <CheckCircle2 size={15} className="toast-ok-icon" />
          )}
          <span>{toast.text}</span>
          <button
            type="button"
            onClick={() => setToast({ type: 'success', text: '' })}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </section>
  )
}
