import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  Info,
  LocateFixed,
  MapPin,
  RefreshCw,
  Search,
  UserCheck,
  X,
  Satellite,
  Flame,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import MapView from '../components/MapView'
import StatusBadge from '../components/StatusBadge'
import { sampleIncidents } from '../data/sampleIncidents'
import { api } from '../services/api'

const ALL_STATUSES = [
  'Detected',
  'Pending Review',
  'Assigned',
  'Under Investigation',
  'Verified',
  'False Alarm',
  'Resolved',
]

const DATE_RANGES = [
  { value: 'all', label: 'All dates', days: null },
  { value: '7d', label: 'Last 7 days', days: 7 },
  { value: '30d', label: 'Last 30 days', days: 30 },
  { value: '90d', label: 'Last 90 days', days: 90 },
]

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

function statusDotClass(status) {
  const key = String(status || '').toLowerCase()
  if (key === 'verified' || key === 'resolved') return 'dot-resolved'
  if (key === 'assigned' || key === 'under investigation') return 'dot-progress'
  if (key === 'false alarm') return 'dot-muted'
  return 'dot-attention'
}

export default function SatelliteMap() {
  const [incidents, setIncidents] = useState([])
  const [satelliteFires, setSatelliteFires] = useState([])
  const [satelliteLoading, setSatelliteLoading] = useState(false)
  const [satelliteError, setSatelliteError] = useState('')
  const [showSatelliteLayer, setShowSatelliteLayer] = useState(true)
  const [satelliteUpdatedAt, setSatelliteUpdatedAt] = useState(null)
  const [search, setSearch] = useState('')
  const [district, setDistrict] = useState('All')
  const [status, setStatus] = useState('All')
  const [severity, setSeverity] = useState('All')
  const [dateRange, setDateRange] = useState('all')

  const [selected, setSelected] = useState(null)
  const [fitVersion, setFitVersion] = useState(0)

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [apiError, setApiError] = useState('')
  const [apiReady, setApiReady] = useState(false)

  const loadIncidents = useCallback(async ({ isRefresh = false } = {}) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    setApiError('')

    try {
      const result = await api('/incidents?limit=100')
      const list = Array.isArray(result) ? result : result.incidents || []
      setIncidents(list)
      setApiReady(true)
    } catch (error) {
      setIncidents(sampleIncidents)
      setApiReady(false)
      setApiError(error?.message || 'Unable to reach the live incident API.')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  const loadSatelliteFires = useCallback(async () => {
    setSatelliteLoading(true)
    setSatelliteError('')
    try {
      const result = await api('/satellite/fires?bbox=72,27,79,33')
      setSatelliteFires(result.fires || [])
      setSatelliteUpdatedAt(result.updatedAt || new Date().toISOString())
      if (!result.configured) setSatelliteError(result.message || 'NASA FIRMS is not configured.')
    } catch (error) {
      setSatelliteFires([])
      setSatelliteError(error.message || 'NASA satellite data is currently unavailable.')
    } finally {
      setSatelliteLoading(false)
    }
  }, [])

  useEffect(() => {
    loadIncidents()
    loadSatelliteFires()
  }, [loadIncidents, loadSatelliteFires])

  useEffect(() => {
    const interval = window.setInterval(loadSatelliteFires, 10 * 60 * 1000)
    return () => window.clearInterval(interval)
  }, [loadSatelliteFires])

  // Escape closes the selected incident panel
  useEffect(() => {
    if (!selected) return
    const onKeyDown = event => {
      if (event.key === 'Escape') setSelected(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selected])

  const districtOptions = useMemo(
    () => ['All', ...new Set(incidents.map(item => item.district).filter(Boolean))].sort((a, b) =>
      a === 'All' ? -1 : b === 'All' ? 1 : a.localeCompare(b)
    ),
    [incidents]
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const range = DATE_RANGES.find(r => r.value === dateRange)
    const cutoff = range?.days ? Date.now() - range.days * 86400000 : null

    return incidents.filter(item => {
      if (q && !`${item.district || ''} ${item.village || ''} ${item.incidentId || ''}`.toLowerCase().includes(q)) {
        return false
      }
      if (district !== 'All' && item.district !== district) return false
      if (status !== 'All' && item.status !== status) return false
      if (severity !== 'All' && item.severity !== severity) return false
      if (cutoff) {
        const ts = Date.parse(item.detectionDate || item.createdAt || '')
        if (Number.isNaN(ts) || ts < cutoff) return false
      }
      return true
    })
  }, [dateRange, district, incidents, search, severity, status])

  // Clear selection if filtered out
  useEffect(() => {
    if (!selected) return
    const selectedId = selected._id || selected.incidentId
    const stillVisible = filtered.some(item => (item._id || item.incidentId) === selectedId)
    if (!stillVisible) setSelected(null)
  }, [filtered, selected])

  const hasActiveFilters = Boolean(
    search.trim() || district !== 'All' || status !== 'All' || severity !== 'All' || dateRange !== 'all'
  )

  function clearFilters() {
    setSearch('')
    setDistrict('All')
    setStatus('All')
    setSeverity('All')
    setDateRange('all')
    setSelected(null)
  }

  const hasSimulated = !apiReady || incidents.some(item => item.isSimulated)

  return (
    <section className="page-enter smap-root">
      {/* Compact Header */}
      <header className="smap-header">
        <div className="smap-header-copy">
          <p className="eyebrow">Geospatial Overview</p>
          <h1>Satellite Map</h1>
          <p className="muted">
            Inspect geolocated incident detections, filter by region or status, and review field
            details.
          </p>
        </div>

        <div className="smap-header-actions">
          <span className="smap-source-pill">
            <i className={`sample-led ${satelliteError ? 'led-sample' : ''}`} />
            {satelliteError ? 'NASA feed not connected' : satelliteLoading ? 'NASA feed syncing' : `NASA FIRMS · ${satelliteFires.length} hotspots`}
          </span>

          <button
            type="button"
            className="outline-btn"
            onClick={() => { loadIncidents({ isRefresh: true }); loadSatelliteFires() }}
            disabled={loading || refreshing}
          >
            <RefreshCw size={14} strokeWidth={1.75} className={refreshing ? 'spin-icon' : ''} />
            <span>{refreshing ? 'Refreshing…' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Honest Data / Error Notice */}
      {apiError ? (
        <div className="dash-notice dash-notice-warn" role="status">
          <AlertCircle size={15} strokeWidth={1.75} />
          <span>
            <b>Live API unavailable:</b> {apiError} Displaying simulated demonstration coordinates.
          </span>
          <button
            type="button"
            className="dash-notice-action"
            onClick={() => { loadIncidents({ isRefresh: true }); loadSatelliteFires() }}
          >
            Retry
          </button>
        </div>
      ) : (
        hasSimulated &&
        !loading && (
          <div className="dash-notice dash-notice-info" role="status">
            <Info size={15} strokeWidth={1.75} />
            <span>
              <b>Demonstration map:</b> Markers represent sample project coordinates on OpenStreetMap
              tiles, not live satellite imagery.
            </span>
          </div>
        )
      )}

      {/* Compact Filter Toolbar */}
      <div className="smap-toolbar">
        <div className="smap-search-box">
          <Search size={15} strokeWidth={1.75} />
          <input
            type="search"
            placeholder="Search village, district, or ID…"
            value={search}
            onChange={event => setSearch(event.target.value)}
            aria-label="Search map incidents"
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

        <div className="smap-filters">
          <select
            className="inc-filter-select"
            value={district}
            onChange={event => setDistrict(event.target.value)}
            aria-label="Filter by district"
          >
            {districtOptions.map(option => (
              <option key={option} value={option}>
                {option === 'All' ? 'All districts' : option}
              </option>
            ))}
          </select>

          <select
            className="inc-filter-select"
            value={status}
            onChange={event => setStatus(event.target.value)}
            aria-label="Filter by status"
          >
            <option value="All">All statuses</option>
            {ALL_STATUSES.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>

          <select
            className="inc-filter-select"
            value={severity}
            onChange={event => setSeverity(event.target.value)}
            aria-label="Filter by severity"
          >
            <option value="All">All severities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          <div className="inc-date-select-wrap">
            <Calendar size={14} strokeWidth={1.75} />
            <select
              className="inc-date-select"
              value={dateRange}
              onChange={event => setDateRange(event.target.value)}
              aria-label="Filter by date"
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
              Clear
            </button>
          )}
        </div>

        <span className="smap-marker-count">
          <b>{filtered.length}</b> marker{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="satellite-live-strip">
        <div className="satellite-live-brand">
          <span className="satellite-live-icon"><Satellite size={17} /></span>
          <div>
            <b>NASA FIRMS · VIIRS active-fire feed</b>
            <span>{satelliteUpdatedAt ? `Feed checked ${formatDateTime(satelliteUpdatedAt)}` : 'Awaiting NASA feed configuration'}</span>
          </div>
        </div>
        <div className="satellite-live-actions">
          <span className="satellite-hotspot-count"><Flame size={14} /> {satelliteFires.length.toLocaleString()} detections</span>
          <label className="satellite-toggle">
            <input type="checkbox" checked={showSatelliteLayer} onChange={event => setShowSatelliteLayer(event.target.checked)} />
            <span>Show satellite layer</span>
          </label>
          <button type="button" className="outline-btn satellite-refresh" onClick={loadSatelliteFires} disabled={satelliteLoading}>
            <RefreshCw size={13} className={satelliteLoading ? 'spin-icon' : ''} /> {satelliteLoading ? 'Syncing' : 'Sync NASA'}
          </button>
        </div>
      </div>
      {satelliteError && (
        <div className="dash-notice dash-notice-warn" role="status">
          <AlertCircle size={15} />
          <span><b>NASA feed not connected:</b> {satelliteError} Add your free MAP_KEY to <code>server/.env</code> and restart the API. No synthetic satellite detections are shown.</span>
          <a className="dash-notice-action" href="https://firms.modaps.eosdis.nasa.gov/api/map_key/" target="_blank" rel="noreferrer">Get NASA key</a>
        </div>
      )}
      {!satelliteError && (
        <div className="satellite-data-note">
          NASA FIRMS near-real-time active-fire observations. Global NRT data is generally available within about 3 hours of satellite observation; this is not continuous video or a guaranteed instant alert.
        </div>
      )}

      {/* Map-First Workspace */}
      <div className="smap-workspace">
        <div className="smap-canvas-wrap">
          <MapView
            incidents={filtered}
            satelliteFires={showSatelliteLayer ? satelliteFires : []}
            className="smap-map"
            selectedIncident={selected}
            onSelectIncident={setSelected}
            colorMode="status"
            fitVersion={fitVersion}
          />

          {/* Floating Fit / Recenter Control */}
          <button
            type="button"
            className="smap-fit-btn"
            onClick={() => {
              setSelected(null)
              setFitVersion(v => v + 1)
            }}
            title="Fit all visible markers"
            aria-label="Fit all visible markers"
          >
            <LocateFixed size={15} strokeWidth={1.75} />
            <span>Fit view</span>
          </button>

          {/* Compact Restrained Legend */}
          <div className="smap-legend" aria-label="Marker status legend">
            <span>
              <i className="dot-attention" /> Needs review
            </span>
            <span>
              <i className="dot-progress" /> In progress
            </span>
            <span>
              <i className="dot-resolved" /> Verified / Resolved
            </span>
            <span>
              <i className="dot-muted" /> False alarm
            </span>
            <span>
              <i className="dot-satellite" /> NASA VIIRS hotspot
            </span>
          </div>
        </div>

        {/* Side Inspector & Incident List */}
        <aside className="smap-rail" aria-label="Incident inspector and list">
          {selected && (
            <div className="smap-detail-card">
              <div className="smap-detail-top">
                <div>
                  <span className="smap-detail-id">{selected.incidentId || selected._id}</span>
                  <StatusBadge>{selected.status || 'Detected'}</StatusBadge>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setSelected(null)}
                  aria-label="Close selected incident"
                >
                  <X size={15} strokeWidth={1.75} />
                </button>
              </div>

              <h3 className="smap-detail-place">
                {selected.village || '—'}, {selected.district || '—'}
              </h3>

              <div className="smap-detail-meta">
                <div>
                  <span>Detected</span>
                  <b>{formatDateTime(selected.detectionDate || selected.createdAt)}</b>
                </div>
                <div>
                  <span>Assigned Officer</span>
                  <b>{selected.assignedOfficer || 'Unassigned'}</b>
                </div>
                <div>
                  <span>Coordinates</span>
                  <b>
                    {Number.isFinite(Number(selected.latitude))
                      ? `${Number(selected.latitude).toFixed(4)}°, ${Number(selected.longitude).toFixed(4)}°`
                      : '—'}
                  </b>
                </div>
                <div>
                  <span>Severity / Confidence</span>
                  <b>
                    {selected.severity || '—'}
                    {selected.confidenceScore !== undefined ? ` · ${selected.confidenceScore}%` : ''}
                  </b>
                </div>
              </div>

              {selected.description && (
                <p className="smap-detail-desc">{selected.description}</p>
              )}

              <Link
                className="primary-btn smap-detail-link"
                to={`/incidents?q=${encodeURIComponent(selected.incidentId || selected._id || '')}`}
              >
                <span>View full details</span>
                <ArrowRight size={14} strokeWidth={1.75} />
              </Link>
            </div>
          )}

          <div className="smap-list-header">
            <div>
              <h3>Incidents</h3>
              <p>Select a marker or item to inspect</p>
            </div>
            <span className="smap-list-badge">{filtered.length}</span>
          </div>

          <div className="smap-list">
            {loading ? (
              <div className="smap-list-empty">Loading geolocated incidents…</div>
            ) : filtered.length > 0 ? (
              filtered.map(item => {
                const id = item._id || item.incidentId
                const isSelected = (selected?._id || selected?.incidentId) === id
                return (
                  <button
                    key={id}
                    type="button"
                    className={`smap-list-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => setSelected(item)}
                  >
                    <span className={`smap-item-dot ${statusDotClass(item.status)}`} />
                    <div className="smap-item-body">
                      <div className="smap-item-top">
                        <b>{item.incidentId || item._id}</b>
                        <StatusBadge>{item.status || 'Detected'}</StatusBadge>
                      </div>
                      <span className="smap-item-place">
                        {item.village || '—'}, {item.district || '—'}
                      </span>
                      <div className="smap-item-foot">
                        <span>
                          <UserCheck size={11} strokeWidth={1.75} />
                          {item.assignedOfficer || 'Unassigned'}
                        </span>
                        <small>{formatDateTime(item.detectionDate || item.createdAt)}</small>
                      </div>
                    </div>
                  </button>
                )
              })
            ) : (
              <div className="smap-list-empty">
                <MapPin size={18} strokeWidth={1.6} />
                <p>No incidents match the active filters.</p>
                {hasActiveFilters && (
                  <button type="button" className="dash-inline-btn" onClick={clearFilters}>
                    Reset filters
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  )
}
