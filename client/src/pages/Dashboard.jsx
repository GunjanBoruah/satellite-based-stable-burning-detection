import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Eye,
  Inbox,
  Info,
  MapPin,
  RefreshCw,
  Search,
  UserCheck,
  X,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { api } from '../services/api'
import { sampleIncidents } from '../data/sampleIncidents'
import StatusBadge from '../components/StatusBadge'
import MapView from '../components/MapView'

const PERIOD_OPTIONS = [
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
  { value: 'all', label: 'All time', days: null },
]

const STATUS_META = [
  { key: 'Detected', color: '#86868b' },
  { key: 'Pending Review', color: '#0071e3' },
  { key: 'Assigned', color: '#5856d6' },
  { key: 'Under Investigation', color: '#d97706' },
  { key: 'Verified', color: '#0284c7' },
  { key: 'Resolved', color: '#1d8f4e' },
  { key: 'False Alarm', color: '#d93025' },
]

const ADMIN_STATUSES = [
  'Detected',
  'Pending Review',
  'Assigned',
  'Under Investigation',
  'Verified',
  'False Alarm',
  'Resolved',
]

const OFFICER_STATUSES = ['Under Investigation', 'Verified', 'False Alarm', 'Resolved']

function formatDateLabel(dateValue) {
  const parsed = new Date(dateValue)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
  }).format(parsed)
}

function formatDateTime(dateValue) {
  const parsed = new Date(dateValue)
  if (Number.isNaN(parsed.getTime())) return '—'
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed)
}

function filterByPeriod(items, periodValue) {
  const option = PERIOD_OPTIONS.find(p => p.value === periodValue)
  if (!option || option.days === null) return items

  const cutoff = Date.now() - option.days * 86400000
  return items.filter(item => {
    const raw = item.detectionDate || item.createdAt
    if (!raw) return false
    const time = Date.parse(raw)
    return !Number.isNaN(time) && time >= cutoff
  })
}

export default function Dashboard({ dashboardRole }) {
  const { user } = useAuth()
  const admin = dashboardRole ? dashboardRole === 'admin' : user?.role === 'admin'

  const [incidents, setIncidents] = useState([])
  const [totalRecords, setTotalRecords] = useState(0)
  const [period, setPeriod] = useState('30d')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedDistrict, setSelectedDistrict] = useState('All')
  const [selectedStatus, setSelectedStatus] = useState('All')

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [dataSource, setDataSource] = useState('api') // 'api' | 'sample'
  const [lastUpdated, setLastUpdated] = useState(null)

  const [selectedIncident, setSelectedIncident] = useState(null)
  const [statusSaving, setStatusSaving] = useState(false)
  const [toast, setToast] = useState('')

  const showToast = useCallback(message => {
    setToast(message)
    window.setTimeout(() => setToast(''), 3600)
  }, [])

  const loadIncidents = useCallback(
    async ({ isRefresh = false, activePeriod = period } = {}) => {
      if (isRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }
      setError('')

      try {
        const params = new URLSearchParams({ limit: '100' })
        if (!admin) {
          params.set('assignedTo', 'me')
        }

        const option = PERIOD_OPTIONS.find(p => p.value === activePeriod)
        if (option?.days) {
          params.set('from', new Date(Date.now() - option.days * 86400000).toISOString())
        }

        const data = await api(`/incidents?${params.toString()}`)
        const list = Array.isArray(data) ? data : data.incidents || []
        const total = typeof data?.total === 'number' ? data.total : list.length

        setIncidents(list)
        setTotalRecords(total)
        setDataSource('api')
        setLastUpdated(new Date())

        if (isRefresh) {
          showToast('Dashboard data refreshed.')
        }
      } catch (err) {
        // Fall back to clearly labeled simulated records when API is unavailable
        const scopedSamples = admin
          ? sampleIncidents
          : sampleIncidents.filter(
              item => item.assignedOfficer === user?.name || item.assignedTo === user?._id
            )
        const filteredSamples = filterByPeriod(scopedSamples, activePeriod)

        setIncidents(filteredSamples)
        setTotalRecords(filteredSamples.length)
        setDataSource('sample')
        setError(err?.message || 'Unable to connect to the live incident API.')
        setLastUpdated(new Date())
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [admin, period, showToast, user?._id, user?.name]
  )

  useEffect(() => {
    loadIncidents({ activePeriod: period })
  }, [loadIncidents, period])

  // Close incident detail modal on Escape
  useEffect(() => {
    if (!selectedIncident) return
    const onKeyDown = event => {
      if (event.key === 'Escape') setSelectedIncident(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedIncident])

  // Reset district/status filter if selected value no longer exists in loaded set
  const districtOptions = useMemo(
    () => ['All', ...new Set(incidents.map(item => item.district).filter(Boolean))],
    [incidents]
  )

  const statusOptions = useMemo(
    () => ['All', ...new Set(incidents.map(item => item.status).filter(Boolean))],
    [incidents]
  )

  // Summary metrics derived directly from fetched incidents
  const stats = useMemo(() => {
    const total = totalRecords || incidents.length
    const pending = incidents.filter(
      item => item.status === 'Detected' || item.status === 'Pending Review'
    ).length
    const assigned = incidents.filter(
      item => item.status === 'Assigned' || item.status === 'Under Investigation'
    ).length
    const resolved = incidents.filter(
      item => item.status === 'Resolved' || item.status === 'Verified'
    ).length
    const highSeverity = incidents.filter(item => item.severity === 'High').length

    return { total, pending, assigned, resolved, highSeverity }
  }, [incidents, totalRecords])

  // Daily incident trend computed from actual detection dates
  const trendData = useMemo(() => {
    const countsByDay = new Map()
    for (const item of incidents) {
      const rawDate = item.detectionDate || item.createdAt
      if (!rawDate) continue
      const parsed = new Date(rawDate)
      if (Number.isNaN(parsed.getTime())) continue
      const isoDay = parsed.toISOString().slice(0, 10)
      countsByDay.set(isoDay, (countsByDay.get(isoDay) || 0) + 1)
    }

    return Array.from(countsByDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([isoDay, count]) => ({
        isoDay,
        day: formatDateLabel(`${isoDay}T00:00:00Z`),
        incidents: count,
      }))
  }, [incidents])

  // Status distribution computed from actual records
  const statusBreakdown = useMemo(() => {
    const total = incidents.length
    if (!total) return []

    return STATUS_META.map(meta => {
      const count = incidents.filter(item => item.status === meta.key).length
      return {
        name: meta.key,
        value: count,
        percentage: Math.round((count / total) * 100),
        color: meta.color,
      }
    }).filter(entry => entry.value > 0)
  }, [incidents])

  // Top districts computed from actual records
  const districtBreakdown = useMemo(() => {
    const counts = new Map()
    for (const item of incidents) {
      if (!item.district) continue
      counts.set(item.district, (counts.get(item.district) || 0) + 1)
    }

    const sorted = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)

    const max = sorted[0]?.count || 1
    return sorted.map(item => ({
      ...item,
      widthPercent: Math.max(8, Math.round((item.count / max) * 100)),
    }))
  }, [incidents])

  // Table & map filtering
  const filteredIncidents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return incidents.filter(item => {
      const matchesDistrict = selectedDistrict === 'All' || item.district === selectedDistrict
      const matchesStatus = selectedStatus === 'All' || item.status === selectedStatus
      const matchesQuery =
        !q ||
        `${item.incidentId || ''} ${item.village || ''} ${item.district || ''}`
          .toLowerCase()
          .includes(q)
      return matchesDistrict && matchesStatus && matchesQuery
    })
  }, [incidents, searchQuery, selectedDistrict, selectedStatus])

  const recentIncidents = useMemo(() => filteredIncidents.slice(0, 8), [filteredIncidents])

  const hasSimulatedRecords = useMemo(
    () => dataSource === 'sample' || incidents.some(item => item.isSimulated),
    [dataSource, incidents]
  )

  async function handleStatusUpdate(incident, nextStatus) {
    if (dataSource !== 'api') {
      showToast('Connect the backend API to persist status updates.')
      return
    }
    setStatusSaving(true)
    try {
      const result = await api(`/incidents/${incident._id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      })
      const updated = result.incident || { ...incident, status: nextStatus }
      setIncidents(prev => prev.map(row => (row._id === incident._id ? updated : row)))
      setSelectedIncident(updated)
      showToast(`${updated.incidentId || updated._id} updated to ${nextStatus}.`)
    } catch (err) {
      showToast(err?.message || 'Could not update incident status.')
    } finally {
      setStatusSaving(false)
    }
  }

  function resetTableFilters() {
    setSearchQuery('')
    setSelectedDistrict('All')
    setSelectedStatus('All')
  }

  const statCards = [
    {
      label: 'Total Incidents',
      value: stats.total,
      footnote:
        stats.highSeverity > 0
          ? `${stats.highSeverity} high severity`
          : 'No high-severity alerts',
      icon: ClipboardList,
      tone: 'blue',
    },
    {
      label: 'Pending Incidents',
      value: stats.pending,
      footnote: 'Detected & pending review',
      icon: Clock3,
      tone: 'amber',
    },
    {
      label: 'Assigned Incidents',
      value: stats.assigned,
      footnote: 'Assigned & under investigation',
      icon: UserCheck,
      tone: 'violet',
    },
    {
      label: 'Resolved Incidents',
      value: stats.resolved,
      footnote: 'Verified & resolved cases',
      icon: CheckCircle2,
      tone: 'green',
    },
  ]

  return (
    <section className="page-enter dash-root">
      {/* Header */}
      <header className="dash-header">
        <div className="dash-header-copy">
          <p className="eyebrow">{admin ? 'Monitoring Overview' : 'Field Response'}</p>
          <h1>{admin ? 'Dashboard' : 'My Dashboard'}</h1>
          <p className="muted">
            {admin
              ? 'Satellite thermal detections, incident status distribution, and district response activity.'
              : 'Your assigned fire detections, investigation progress, and field verification status.'}
          </p>
        </div>

        <div className="dash-header-controls">
          <label className="dash-period-wrap" aria-label="Reporting period">
            <span className="dash-period-label">Period</span>
            <select
              className="dash-period-select"
              value={period}
              onChange={event => {
                setPeriod(event.target.value)
                setSelectedDistrict('All')
                setSelectedStatus('All')
              }}
            >
              {PERIOD_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="outline-btn dash-refresh-btn"
            onClick={() => loadIncidents({ isRefresh: true })}
            disabled={loading || refreshing}
          >
            <RefreshCw size={14} strokeWidth={1.75} className={refreshing ? 'spin-icon' : ''} />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Honest data source / error notices */}
      {error && (
        <div className="dash-notice dash-notice-warn" role="status">
          <AlertCircle size={15} strokeWidth={1.75} />
          <span>
            <b>Live API unavailable:</b> {error} Showing clearly labeled simulated demonstration
            records.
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

      {!error && hasSimulatedRecords && !loading && (
        <div className="dash-notice dash-notice-info" role="status">
          <Info size={15} strokeWidth={1.75} />
          <span>
            <b>Demonstration dataset:</b> Records marked as simulated are sample detections for
            evaluation, not live satellite observations.
          </span>
        </div>
      )}

      {/* Four Summary Statistics Cards */}
      <div className="dash-stat-grid">
        {loading
          ? Array.from({ length: 4 }).map((_, idx) => (
              <div className="stat-card dash-skeleton-card" key={idx} aria-hidden="true">
                <div className="skeleton-line w-28" />
                <div className="skeleton-value" />
                <div className="skeleton-line w-36" />
              </div>
            ))
          : statCards.map(({ label, value, footnote, icon: Icon, tone }) => (
              <article className="stat-card dash-stat-card" key={label}>
                <div className="stat-card-top">
                  <span>{label}</span>
                  <span className={`stat-icon ${tone}`}>
                    <Icon size={16} strokeWidth={1.75} />
                  </span>
                </div>
                <div className="stat-value">{value.toLocaleString()}</div>
                <div className="stat-foot">
                  <span>{footnote}</span>
                </div>
              </article>
            ))}
      </div>

      {/* Main Analytics Row: Trends + Status Distribution */}
      <div className="dashboard-main-grid">
        <article className="panel dash-panel">
          <div className="panel-heading">
            <div>
              <h3>Incident Trends</h3>
              <p>Detections grouped by date across the selected period</p>
            </div>
            <span className="panel-caption">{incidents.length} RECORDS</span>
          </div>

          {loading ? (
            <div className="dash-chart-skeleton" aria-hidden="true" />
          ) : trendData.length > 0 ? (
            <div className="dash-chart-box">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 14, right: 10, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="appleBlueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0071e3" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="#0071e3" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="#e5e5ea" strokeDasharray="3 4" />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#86868b' }}
                    dy={8}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fontSize: 11, fill: '#86868b' }}
                  />
                  <Tooltip
                    contentStyle={{
                      background: '#ffffff',
                      borderRadius: 10,
                      border: '1px solid rgba(0, 0, 0, 0.08)',
                      boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
                      fontSize: 12,
                      color: '#1d1d1f',
                    }}
                    formatter={value => [`${value} incident${value === 1 ? '' : 's'}`, 'Detections']}
                  />
                  <Area
                    type="monotone"
                    dataKey="incidents"
                    stroke="#0071e3"
                    strokeWidth={2}
                    fill="url(#appleBlueFill)"
                    activeDot={{ r: 4.5, fill: '#0071e3', stroke: '#ffffff', strokeWidth: 2 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="dash-empty-box">
              <Inbox size={20} strokeWidth={1.6} />
              <p>No incident detections recorded for this period.</p>
              {period !== 'all' && (
                <button
                  type="button"
                  className="dash-inline-btn"
                  onClick={() => setPeriod('all')}
                >
                  Show all time
                </button>
              )}
            </div>
          )}
        </article>

        <article className="panel dash-panel">
          <div className="panel-heading">
            <div>
              <h3>Status Distribution</h3>
              <p>Breakdown across workflow stages</p>
            </div>
            <span className="panel-caption">SHARE</span>
          </div>

          {loading ? (
            <div className="dash-chart-skeleton" aria-hidden="true" />
          ) : statusBreakdown.length > 0 ? (
            <>
              <div className="status-chart-wrap">
                <ResponsiveContainer width="100%" height={176}>
                  <PieChart>
                    <Pie
                      data={statusBreakdown}
                      innerRadius={54}
                      outerRadius={74}
                      paddingAngle={3}
                      dataKey="value"
                      stroke="none"
                    >
                      {statusBreakdown.map(item => (
                        <Cell key={item.name} fill={item.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: '#ffffff',
                        borderRadius: 10,
                        border: '1px solid rgba(0, 0, 0, 0.08)',
                        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.08)',
                        fontSize: 12,
                      }}
                      formatter={(value, name) => [`${value} (${Math.round((value / incidents.length) * 100)}%)`, name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-label">
                  <b>{incidents.length}</b>
                  <span>Total</span>
                </div>
              </div>

              <div className="dash-status-legend">
                {statusBreakdown.map(item => (
                  <div className="dash-legend-row" key={item.name}>
                    <span>
                      <i style={{ background: item.color }} />
                      {item.name}
                    </span>
                    <b>
                      {item.value} <small>({item.percentage}%)</small>
                    </b>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="dash-empty-box">
              <Inbox size={20} strokeWidth={1.6} />
              <p>No status data available for this period.</p>
            </div>
          )}
        </article>
      </div>

      {/* Geographic Overview */}
      <article className="panel dash-geo-panel">
        <div className="panel-heading">
          <div>
            <h3>Geographic Incident Overview</h3>
            <p>
              Spatial distribution of recorded detections
              {hasSimulatedRecords ? ' · includes simulated markers' : ''}
            </p>
          </div>
          <Link className="text-link" to="/map">
            Open full map <ArrowRight size={14} strokeWidth={1.75} />
          </Link>
        </div>

        <div className="dash-geo-grid">
          <div className="dash-geo-map-col">
            <MapView incidents={filteredIncidents} className="dash-preview-map" />
            <div className="map-preview-foot">
              <span>
                <i className="map-dot high" />
                High severity
              </span>
              <span>
                <i className="map-dot med" />
                Medium
              </span>
              <span>
                <i className="map-dot low" />
                Low
              </span>
              <span className="map-preview-caption">
                {filteredIncidents.length} marker{filteredIncidents.length === 1 ? '' : 's'} displayed
              </span>
            </div>
          </div>

          <div className="dash-geo-districts">
            <div className="dash-geo-subhead">
              <span>Top Districts</span>
              <Link className="subtle-link" to="/reports">
                Reports
              </Link>
            </div>

            {districtBreakdown.length > 0 ? (
              <div className="dash-district-list">
                {districtBreakdown.map(item => (
                  <div className="dash-district-row" key={item.name}>
                    <div className="dash-district-meta">
                      <span>{item.name}</span>
                      <b>{item.count}</b>
                    </div>
                    <div className="dash-district-bar">
                      <div style={{ width: `${item.widthPercent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="dash-empty-compact">
                <MapPin size={16} strokeWidth={1.6} />
                <span>No district coordinates in this period.</span>
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Recent Incidents Table */}
      <article className="panel table-panel dash-table-panel">
        <div className="panel-heading table-panel-heading dash-table-head">
          <div>
            <h3>{admin ? 'Recent Incidents' : 'My Recent Incidents'}</h3>
            <p>Click any row to inspect satellite coordinates and incident details</p>
          </div>

          <div className="table-filter-bar">
            <div className="table-search-box">
              <Search size={14} strokeWidth={1.75} />
              <input
                type="search"
                placeholder="Search ID, village, district…"
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                aria-label="Filter recent incidents"
              />
            </div>

            <select
              className="table-filter-select"
              value={selectedDistrict}
              onChange={event => setSelectedDistrict(event.target.value)}
              aria-label="Filter by district"
            >
              {districtOptions.map(district => (
                <option key={district} value={district}>
                  {district === 'All' ? 'All districts' : district}
                </option>
              ))}
            </select>

            <select
              className="table-filter-select"
              value={selectedStatus}
              onChange={event => setSelectedStatus(event.target.value)}
              aria-label="Filter by status"
            >
              {statusOptions.map(status => (
                <option key={status} value={status}>
                  {status === 'All' ? 'All statuses' : status}
                </option>
              ))}
            </select>

            <Link className="outline-btn" to={admin ? '/incidents' : '/assignments'}>
              View all <ArrowRight size={14} strokeWidth={1.75} />
            </Link>
          </div>
        </div>

        <div className="table-scroll">
          <table className="data-table dash-data-table">
            <thead>
              <tr>
                <th>INCIDENT</th>
                <th>LOCATION</th>
                <th>DETECTED</th>
                <th>CONFIDENCE</th>
                <th>SEVERITY</th>
                <th>STATUS</th>
                <th aria-label="Details" />
              </tr>
            </thead>
            <tbody>
              {!loading &&
                recentIncidents.map(item => (
                  <tr
                    key={item._id || item.incidentId}
                    className="dash-clickable-row"
                    onClick={() => setSelectedIncident(item)}
                  >
                    <td>
                      <span className="incident-ref">{item.incidentId || item._id}</span>
                    </td>
                    <td>
                      <span className="table-place">{item.village || '—'}</span>
                      <span className="table-sub">
                        {item.district || '—'}
                        {item.state ? `, ${item.state}` : ''}
                      </span>
                    </td>
                    <td>{formatDateLabel(item.detectionDate || item.createdAt)}</td>
                    <td>
                      <span className="confidence">
                        <span>
                          <i style={{ width: `${item.confidenceScore ?? 0}%` }} />
                        </span>
                        {item.confidenceScore ?? 0}%
                      </span>
                    </td>
                    <td>
                      <span
                        className={`severity severity-${String(item.severity || 'low').toLowerCase()}`}
                      >
                        <i />
                        {item.severity || 'Low'}
                      </span>
                    </td>
                    <td>
                      <StatusBadge>{item.status || 'Detected'}</StatusBadge>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="row-action"
                        onClick={event => {
                          event.stopPropagation()
                          setSelectedIncident(item)
                        }}
                        aria-label={`Inspect ${item.incidentId || item._id}`}
                      >
                        <Eye size={14} strokeWidth={1.75} />
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>

          {loading && (
            <div className="empty-table">Loading incident records…</div>
          )}

          {!loading && recentIncidents.length === 0 && (
            <div className="empty-table dash-empty-table">
              <p>No incidents match the current period or filters.</p>
              {(searchQuery || selectedDistrict !== 'All' || selectedStatus !== 'All') && (
                <button type="button" className="dash-inline-btn" onClick={resetTableFilters}>
                  Reset filters
                </button>
              )}
            </div>
          )}
        </div>
      </article>

      <footer className="footer-note">
        <span>
          Fieldwatch · {dataSource === 'api' ? 'Connected to live incident database' : 'Demonstration mode (simulated records)'}
        </span>
        <span>
          {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Syncing…'}
          <span className="sample-led" />
        </span>
      </footer>

      {/* Incident Detail Modal */}
      {selectedIncident && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSelectedIncident(null)
          }}
        >
          <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="incident-modal-title">
            <div className="modal-header">
              <div>
                <p className="eyebrow">Incident Dossier</p>
                <h2 id="incident-modal-title">
                  {selectedIncident.incidentId || selectedIncident._id}
                </h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setSelectedIncident(null)}
                aria-label="Close incident details"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="incident-detail-grid">
              <div>
                <span>LOCATION</span>
                <b>
                  {selectedIncident.village || '—'}, {selectedIncident.district || '—'}
                  {selectedIncident.state ? `, ${selectedIncident.state}` : ''}
                </b>
              </div>
              <div>
                <span>DETECTED</span>
                <b>{formatDateTime(selectedIncident.detectionDate || selectedIncident.createdAt)}</b>
              </div>
              <div>
                <span>COORDINATES</span>
                <b>
                  {Number.isFinite(Number(selectedIncident.latitude))
                    ? `${Number(selectedIncident.latitude).toFixed(4)}°, ${Number(selectedIncident.longitude).toFixed(4)}°`
                    : '—'}
                </b>
              </div>
              <div>
                <span>CONFIDENCE &amp; SEVERITY</span>
                <b>
                  {selectedIncident.confidenceScore ?? '—'}% · {selectedIncident.severity || '—'}
                </b>
              </div>
              <div>
                <span>SATELLITE SOURCE</span>
                <b>{selectedIncident.satelliteSource || 'Officer report'}</b>
              </div>
              <div>
                <span>ASSIGNED OFFICER</span>
                <b>{selectedIncident.assignedOfficer || 'Unassigned'}</b>
              </div>
              <div className="detail-description">
                <span>DESCRIPTION</span>
                <b>{selectedIncident.description || 'No description provided.'}</b>
              </div>
              {selectedIncident.investigationNotes && (
                <div className="detail-description">
                  <span>INVESTIGATION NOTES</span>
                  <b>{selectedIncident.investigationNotes}</b>
                </div>
              )}
            </div>

            <div className="dash-modal-footer">
              <div className="dash-modal-status">
                <label htmlFor="modal-status-select">Status</label>
                <select
                  id="modal-status-select"
                  className="status-select"
                  value={selectedIncident.status || 'Detected'}
                  disabled={statusSaving || dataSource !== 'api'}
                  onChange={event => handleStatusUpdate(selectedIncident, event.target.value)}
                >
                  {(admin
                    ? ADMIN_STATUSES
                    : [...new Set([selectedIncident.status, ...OFFICER_STATUSES].filter(Boolean))]
                  ).map(status => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>

              <div className="dash-modal-links">
                <Link className="outline-btn" to="/map">
                  View on map
                </Link>
                <Link className="primary-btn" to={admin ? '/incidents' : '/assignments'}>
                  Manage in register <ArrowRight size={14} strokeWidth={1.75} />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast-message" role="status">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast('')} aria-label="Dismiss notification">
            <X size={15} />
          </button>
        </div>
      )}
    </section>
  )
}
