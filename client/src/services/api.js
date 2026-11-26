const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

export async function api(path, options = {}) {
  const token = localStorage.getItem('fieldwatch_token') || sessionStorage.getItem('fieldwatch_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(payload.message || 'The request could not be completed.')
  return payload
}

// Fallback intelligence for when backend server is in offline/demo mode
const LOCAL_BOT_KB = [
  {
    keys: ['hotspot', 'count', 'kitne', 'today', 'aaj', 'active', 'stat', 'district'],
    reply: `**Satellite hotspot data**

Live satellite detections are not available in offline assistant mode, so I will not invent hotspot totals or district rankings.

Open the Satellite Map and check the NASA FIRMS VIIRS layer after the server has been configured with a valid NASA FIRMS MAP_KEY. NASA's global near-real-time active-fire observations are generally available within about three hours of satellite observation.`,
    suggestions: ['What are CRM subsidies?', 'How does satellite detect stubble burning?', 'View satellite map']
  },
  {
    keys: ['subsidy', 'subsidies', 'crm', 'machine', 'happy seeder', 'super sms', 'baler', 'paisa'],
    reply: `**Crop Residue Management (CRM) support**

Subsidy percentages, eligible machinery, application windows, and beneficiary rules depend on the current central and state scheme notifications. Please verify the latest details with the Punjab Agriculture Department or the official government portal before purchasing equipment or submitting an application. This offline assistant cannot confirm current eligibility or payment status.`,
    suggestions: ['How to apply for CRM subsidy?', 'What is Happy Seeder cost?', 'Active fire hotspots']
  },
  {
    keys: ['satellite', 'modis', 'viirs', 'sentinel', 'sensor', 'resolution', 'thermal', 'frp'],
    reply: `**How satellite fire monitoring works**

NASA FIRMS distributes active-fire and thermal-anomaly observations from sensors including VIIRS and MODIS. VIIRS active-fire products have a nominal 375 m pixel footprint. These detections are useful for locating possible fires, but a hotspot is not proof of stubble burning; field verification and local context are still important. Sentinel-2 imagery can help assess burn scars after an event, but it is not the live hotspot feed used on this map.`,
    suggestions: ['Today satellite pass times', 'How accurate is detection?', 'Show active fire hotspots']
  },
  {
    keys: ['aqi', 'air quality', 'smog', 'pollution', 'pm2.5', 'smoke', 'health'],
    reply: `**Air quality monitoring**

This offline assistant does not have a live air-quality station feed, so it cannot report a current AQI or pollutant concentration. For current readings, use the CPCB or relevant state pollution-control-board monitoring dashboard. Crop-residue burning can emit particulate matter and other combustion pollutants, while actual exposure depends on weather, wind, and local conditions.`,
    suggestions: ['Check wind direction', 'District hotspots', 'Safety guidelines']
  },
  {
    keys: ['penalty', 'fine', 'law', 'legal', 'punishment', 'challan', 'ngt'],
    reply: `**Crop-residue burning rules**\n\nApplicable rules, environmental compensation, and enforcement procedures can change and depend on current government and court directions. Check the latest notifications from the Punjab Pollution Control Board, the Commission for Air Quality Management, and the relevant district administration before relying on a penalty amount. This offline assistant does not provide legal advice.`,
    suggestions: ['Show CRM subsidies', 'Alternative to burning', 'Report an incident']
  }
]

export const chatApi = {
  async sendMessage(message, conversationHistory = []) {
    try {
      return await api('/chat', {
        method: 'POST',
        body: JSON.stringify({ message, conversationHistory })
      })
    } catch {
      // Graceful offline intelligent responder
      const clean = String(message).toLowerCase()
      for (const item of LOCAL_BOT_KB) {
        if (item.keys.some(k => clean.includes(k))) {
          return {
            reply: item.reply,
            suggestions: item.suggestions,
            timestamp: new Date().toISOString()
          }
        }
      }
      return {
        reply: `**AeroBot Satellite Assistant:** 🛰️\n\nI received your query regarding "${message}".\n\nI can explain **NASA FIRMS fire detections**, satellite sensor basics, crop-residue management concepts, and how to verify official air-quality or subsidy information.\n\nPlease select one of the quick topics below or ask a specific question!`,
        suggestions: [
          '🔥 Active fire hotspots today',
          '🌾 Crop-residue management support',
          '🛰️ VIIRS vs MODIS satellite detection',
          '💨 Regional AQI & smoke impact'
        ],
        timestamp: new Date().toISOString()
      }
    }
  },

  async getSuggestions() {
    try {
      const data = await api('/chat/suggestions')
      return data.suggestions || []
    } catch {
      return [
        '🔥 Active fire hotspots today',
        '🌾 Crop-residue management support',
        '🛰️ VIIRS vs MODIS satellite detection',
        '💨 Regional AQI & smoke impact',
        '⚖️ Where to verify current regulations'
      ]
    }
  }
}

export { API_URL }
