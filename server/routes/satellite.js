import express from 'express'

const router = express.Router()
const CACHE_TTL_MS = 10 * 60 * 1000
let cache = { expiresAt: 0, key: '', bbox: '', fires: [] }

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return []
  const headers = lines[0].split(',').map(value => value.trim())
  if (!headers.includes('latitude') || !headers.includes('longitude')) {
    throw new Error('NASA FIRMS returned an unexpected response. Verify the MAP_KEY and dataset availability.')
  }
  return lines.slice(1).map(line => {
    const values = line.split(',')
    return Object.fromEntries(headers.map((header, index) => [header, values[index]?.trim() ?? '']))
  })
}

function validBbox(value) {
  const parts = String(value || '').split(',').map(Number)
  if (parts.length !== 4 || parts.some(n => !Number.isFinite(n))) return null
  const [west, south, east, north] = parts
  if (west < -180 || east > 180 || south < -90 || north > 90 || west >= east || south >= north) return null
  if (east - west > 30 || north - south > 20) return null
  return parts.join(',')
}

router.get('/fires', async (req, res) => {
  const mapKey = process.env.NASA_FIRMS_MAP_KEY
  if (!mapKey) {
    return res.status(503).json({
      message: 'NASA FIRMS is not configured. Add NASA_FIRMS_MAP_KEY to server/.env.',
      configured: false,
      source: 'NASA FIRMS',
      fires: [],
    })
  }

  const bbox = validBbox(req.query.bbox) || '72,27,79,33'
  const cacheKey = `${mapKey}:${bbox}`
  if (cache.key === cacheKey && cache.expiresAt > Date.now()) {
    return res.json({ source: 'NASA FIRMS VIIRS NRT', updatedAt: new Date().toISOString(), cached: true, configured: true, fires: cache.fires })
  }

  const sensors = ['VIIRS_SNPP_NRT', 'VIIRS_NOAA20_NRT', 'VIIRS_NOAA21_NRT']
  try {
    const responses = await Promise.all(sensors.map(async sensor => {
      const url = `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(mapKey)}/${sensor}/${bbox}/1`
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) })
      if (!response.ok) throw new Error(`NASA FIRMS ${sensor} returned HTTP ${response.status}`)
      return { sensor, rows: parseCsv(await response.text()) }
    }))

    const fires = responses.flatMap(({ sensor, rows }) => rows.map(row => ({
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      brightness: Number(row.bright_ti4 || row.brightness || row.bright_t31 || 0),
      confidence: row.confidence || 'unknown',
      frp: Number(row.frp || 0),
      acquisitionDate: row.acq_date || null,
      acquisitionTime: row.acq_time || null,
      satellite: row.satellite || sensor,
      instrument: row.instrument || 'VIIRS',
      daynight: row.daynight || null,
      source: sensor,
    })).filter(row => Number.isFinite(row.latitude) && Number.isFinite(row.longitude)
      && row.latitude >= -90 && row.latitude <= 90 && row.longitude >= -180 && row.longitude <= 180))

    // De-duplicate overlapping detections across sensors at near-identical coordinates and acquisition times.
    const unique = [...new Map(fires.map(fire => [
      `${fire.latitude.toFixed(3)}:${fire.longitude.toFixed(3)}:${fire.acquisitionDate}:${fire.acquisitionTime}`,
      fire,
    ])).values()]

    cache = { key: cacheKey, bbox, expiresAt: Date.now() + CACHE_TTL_MS, fires: unique }
    res.json({ source: 'NASA FIRMS VIIRS NRT', updatedAt: new Date().toISOString(), cached: false, configured: true, fires: unique })
  } catch (error) {
    res.status(502).json({ message: 'Could not retrieve current fire detections from NASA FIRMS.', detail: error.message, configured: true, source: 'NASA FIRMS', fires: [] })
  }
})

export default router
