import { useEffect, useMemo } from 'react'
import { CircleMarker, MapContainer, TileLayer, Tooltip, ZoomControl, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

const DEFAULT_CENTER = [30.68, 76.45]
const DEFAULT_ZOOM = 8

const SEVERITY_COLORS = {
  high: '#d93025',
  medium: '#d97706',
  low: '#ca8a04',
}

const STATUS_COLORS = {
  detected: '#d93025',
  'pending review': '#d93025',
  assigned: '#d97706',
  'under investigation': '#d97706',
  verified: '#1d8f4e',
  resolved: '#1d8f4e',
  'false alarm': '#86868b',
}

function getMarkerColor(item, colorMode) {
  if (colorMode === 'status') {
    const key = String(item.status || 'detected').toLowerCase()
    return STATUS_COLORS[key] || '#0071e3'
  }
  const key = String(item.severity || 'low').toLowerCase()
  return SEVERITY_COLORS[key] || SEVERITY_COLORS.low
}

function MapViewportController({ selectedIncident, points, fitVersion }) {
  const map = useMap()

  useEffect(() => {
    if (!selectedIncident) return
    const lat = Number(selectedIncident.latitude)
    const lng = Number(selectedIncident.longitude)
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.flyTo([lat, lng], Math.max(map.getZoom(), 10), { duration: 0.45 })
    }
  }, [map, selectedIncident])

  useEffect(() => {
    if (!fitVersion) return
    if (points.length === 0) {
      map.flyTo(DEFAULT_CENTER, DEFAULT_ZOOM, { duration: 0.45 })
      return
    }
    if (points.length === 1) {
      map.flyTo([Number(points[0].latitude), Number(points[0].longitude)], 10, { duration: 0.45 })
      return
    }
    const bounds = points.map(p => [Number(p.latitude), Number(p.longitude)])
    map.fitBounds(bounds, { padding: [44, 44], maxZoom: 11, animate: true })
  }, [fitVersion, map, points])

  return null
}

export default function MapView({
  incidents = [],
  satelliteFires = [],
  className = '',
  selectedIncident = null,
  onSelectIncident = null,
  colorMode = 'severity',
  fitVersion = 0,
}) {
  const points = useMemo(() => {
    const valid = incidents.filter(
      item => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude))
    )

    // Apply tiny deterministic display offset only if exact coordinates overlap
    const seen = new Map()
    return valid.map((item, idx) => {
      const lat = Number(item.latitude)
      const lng = Number(item.longitude)
      const coordKey = `${lat.toFixed(4)},${lng.toFixed(4)}`
      const count = seen.get(coordKey) || 0
      seen.set(coordKey, count + 1)

      if (count === 0) {
        return { item, lat, lng, key: item._id || item.incidentId || idx }
      }
      const angle = count * 2.1
      const offset = 0.004 * Math.ceil(count / 3)
      return {
        item,
        lat: lat + Math.sin(angle) * offset,
        lng: lng + Math.cos(angle) * offset,
        key: item._id || item.incidentId || idx,
      }
    })
  }, [incidents])

  const selectedId = selectedIncident?._id || selectedIncident?.incidentId

  return (
    <div className={`leaflet-wrap ${className}`}>
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        scrollWheelZoom
        zoomControl={false}
        className="leaflet-map"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ZoomControl position="bottomright" />
        <MapViewportController
          selectedIncident={selectedIncident}
          points={points.map(p => ({ latitude: p.lat, longitude: p.lng }))}
          fitVersion={fitVersion}
        />

        {satelliteFires.map((fire, index) => (
          <CircleMarker
            key={`nasa-fire-${fire.source}-${fire.latitude}-${fire.longitude}-${fire.acquisitionTime}-${index}`}
            center={[fire.latitude, fire.longitude]}
            radius={6}
            pathOptions={{ color: '#fff7ed', weight: 1.5, fillColor: '#f97316', fillOpacity: 0.9 }}
          >
            <Tooltip direction="top" offset={[0, -5]}>
              <div className="map-marker-tooltip">
                <b>NASA VIIRS fire detection</b>
                <span>{fire.latitude.toFixed(4)}, {fire.longitude.toFixed(4)}</span>
                <small>{fire.confidence} confidence · FRP {fire.frp || 0} MW</small>
                <small>{fire.acquisitionDate || 'Date unavailable'} {fire.acquisitionTime || ''} UTC</small>
              </div>
            </Tooltip>
          </CircleMarker>
        ))}

        {points.map(({ item, lat, lng, key }) => {
          const itemId = item._id || item.incidentId
          const isSelected = Boolean(selectedId && itemId === selectedId)
          const fill = getMarkerColor(item, colorMode)
          const baseRadius = item.severity === 'High' ? 8 : 6.5

          return (
            <CircleMarker
              key={key}
              center={[lat, lng]}
              radius={isSelected ? 10 : baseRadius}
              pathOptions={{
                color: isSelected ? '#0071e3' : '#ffffff',
                weight: isSelected ? 3 : 2,
                fillColor: fill,
                fillOpacity: isSelected ? 1 : 0.9,
              }}
              eventHandlers={
                onSelectIncident
                  ? {
                      click: () => onSelectIncident(item),
                    }
                  : undefined
              }
            >
              <Tooltip direction="top" offset={[0, -6]}>
                <div className="map-marker-tooltip">
                  <b>{item.incidentId || item._id}</b>
                  <span>
                    {item.village || '—'}, {item.district || '—'}
                  </span>
                  <small>
                    {item.status || 'Detected'} · {item.severity || 'Low'}
                  </small>
                </div>
              </Tooltip>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
