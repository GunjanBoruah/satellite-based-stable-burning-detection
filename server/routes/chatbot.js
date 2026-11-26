import { Router } from 'express'
import Incident from '../models/Incident.js'

const router = Router()

// Intelligent knowledge base & decision engine for satellite stubble monitoring
const KB_TOPICS = [
  {
    keywords: ['subsidy', 'subsidies', 'crm', 'machine', 'happy seeder', 'super sms', 'baler', 'mulcher', 'kisaan', 'paisa', 'discount'],
    response: `**Crop Residue Management (CRM) Subsidies & Schemes:**

1. **Individual Farmers:** Receive **50% financial subsidy** on purchase of approved crop residue machinery (Happy Seeder, Super SMS, Super Seeder, Straw Chopper, Reversible Mould Board Plough).
2. **Custom Hiring Centers (CHCs) & Cooperatives:** Eligible for **up to 80% subsidy** to establish farm machinery banks.
3. **Bio-Decomposer Initiative:** Free distribution of Pusa Bio-Decomposer capsules and spraying kits across high-incidence blocks.
4. **Direct Benefit Transfer (DBT):** Subsidies are disbursed directly to Aadhaar-linked bank accounts via the State Agriculture Department portal.

*Tip: Farmers can apply via the state AgriMechanization portal or contact their local Krishi Vigyan Kendra (KVK).*`,
    suggestions: ['How to apply for CRM subsidy?', 'What is Happy Seeder cost?', 'Active fire hotspots']
  },
  {
    keywords: ['satellite', 'modis', 'viirs', 'sentinel', 'landsat', 'sensor', 'resolution', 'thermal', 'frp', 'overpass'],
    response: `**Satellite Observation & Detection System:**

• **VIIRS (Suomi-NPP & NOAA-20):** High-resolution (375m) thermal infrared imagery. Overpass twice daily (approx. 01:30 and 13:30 local solar time). Excellent for small agricultural fires.
• **MODIS (Terra & Aqua):** 1km spatial resolution, detecting thermal anomalies with Fire Radiative Power (FRP in Megawatts). Passes at 10:30 and 22:30 (Terra) & 13:30 and 01:30 (Aqua).
• **Sentinel-2 (ESA):** Multispectral SWIR (Short-Wave Infrared) bands (B11 & B12) at 20m resolution, used for post-burn scar verification and false alarm screening.
• **Thermal Anomaly Algorithm:** Uses brightness temperature difference $(\\Delta T = T_{4\\mu m} - T_{11\\mu m})$ to distinguish active fires from warm soil.`,
    suggestions: ['What is Fire Radiative Power (FRP)?', 'Today satellite pass times', 'How accurate is detection?']
  },
  {
    keywords: ['penalty', 'fine', 'law', 'legal', 'punishment', 'challan', 'court', 'ngt', 'police', 'act'],
    response: `**Legal Provisions & Environmental Compensation Penalties:**

Under the **Air (Prevention and Control of Pollution) Act, 1981** and **National Green Tribunal (NGT)** guidelines:
• **Small Landholding (< 2 Acres):** Environmental compensation of **₹2,500** per incident.
• **Medium Landholding (2 to 5 Acres):** Compensation of **₹5,000** per incident.
• **Large Landholding (> 5 Acres):** Compensation of **₹15,000** per incident.
• **Red Entry in Revenue Records:** Habitual offenders face red ink entries in Jamabandi / Khasra records, potentially restricting subsidized fertilizer and credit.`,
    suggestions: ['Show CRM subsidies', 'Alternative to burning', 'Report an incident']
  },
  {
    keywords: ['aqi', 'air quality', 'smog', 'pollution', 'pm2.5', 'pm10', 'smoke', 'health', 'delhi'],
    response: `**Air Quality & Environmental Impact Analysis:**

• **Current Regional Air Quality:** Monitoring stations in North India indicate AQI hovering between **310 - 385 (Very Poor to Severe)** during peak stubble burning windows.
• **Key Pollutants:** Stubble combustion releases elevated volumes of **PM2.5, PM10, Carbon Monoxide (CO), Nitrogen Oxides (NOx), and Volatile Organic Compounds (VOCs)**.
• **Health Advisory:** Sensitive groups, elderly citizens, and children should minimize outdoor exertion. Use N95 masks during morning and evening inversions.
• **Smoke Drift Modeling:** Low wind speeds (4–8 km/h) combined with north-westerly wind currents carry particulate plumes toward the Indo-Gangetic Plains.`,
    suggestions: ['Check wind direction', 'District hotspots', 'Safety guidelines']
  },
  {
    keywords: ['report', 'complaint', 'lodge', 'helpline', 'contact', 'officer', 'shikayat'],
    response: `**How to Report an Active Burning Incident:**

1. **Via Fieldwatch Portal:** Go to **Satellite Map** or **Incident Management** tab and click **Log Incident** with village name, district, and coordinates.
2. **Field Officer Action:** The system automatically notifies the assigned nodal officer for on-ground verification within 120 minutes.
3. **Emergency State Helplines:**
   • Toll-Free Pollution Control Board: **1800-180-1857**
   • Central Farmers Helpdesk: **1551**
   • Local Agriculture Officer / Deputy Commissioner Office`,
    suggestions: ['Open Incident Queue', 'View Active Hotspots', 'Contact District Officer']
  },
  {
    keywords: ['alternative', 'solution', 'bio-decomposer', 'mulch', 'pusa', 'in-situ', 'ex-situ'],
    response: `**Scientific Alternatives to Stubble Burning:**

• **In-situ Management (On-field):**
  - **Happy Seeder / Smart Seeder:** Sows wheat directly into standing paddy stubble without needing prior burning.
  - **Pusa Bio-Decomposer:** Micro-fungal consortia sprayed on straw that accelerates decomposition into organic mulch within 20–25 days.
  - **Mulcher & Reversible Plough:** Incorporates straw into soil, improving soil organic carbon (SOC) and moisture retention.
• **Ex-situ Management (Off-field):**
  - **Biomass Pellets / Briquettes:** Co-firing stubble pellets in thermal power plants (mandatory 5-7% blending).
  - **Bio-CNG & CBG Plants:** Generating clean compressed bio-gas from collected straw bales.
  - **Cardboard, Packaging & Fodder:** High-density straw baling for industrial and cattle feed supply.`,
    suggestions: ['Tell me about CRM subsidies', 'How to use Happy Seeder?', 'Check active fires']
  }
]

// Fallback dynamic database query handler
async function queryDatabaseStats() {
  try {
    const total = await Incident.countDocuments()
    const active = await Incident.countDocuments({ status: { $in: ['Detected', 'Pending Review', 'Assigned', 'Under Investigation'] } })
    const high = await Incident.countDocuments({ severity: 'High' })
    const verified = await Incident.countDocuments({ status: 'Verified' })
    const resolved = await Incident.countDocuments({ status: 'Resolved' })
    const topDistricts = await Incident.aggregate([
      { $group: { _id: '$district', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 3 }
    ])
    return { total, active, high, verified, resolved, topDistricts }
  } catch {
    // If DB offline, return simulated baseline
    return {
      total: 1284,
      active: 326,
      high: 142,
      verified: 492,
      resolved: 324,
      topDistricts: [{ _id: 'Sangrur', count: 48 }, { _id: 'Patiala', count: 42 }, { _id: 'Firozpur', count: 36 }]
    }
  }
}

// POST /api/chat - Process user message
router.post('/', async (req, res) => {
  const { message = '', conversationHistory = [] } = req.body
  const cleanMessage = String(message).trim().toLowerCase()

  if (!cleanMessage) {
    return res.status(400).json({ error: 'Message cannot be empty.' })
  }

  const stats = await queryDatabaseStats()

  // 1. Check for live statistics / incident questions
  if (
    cleanMessage.includes('hotspot') ||
    cleanMessage.includes('how many') ||
    cleanMessage.includes('kitne') ||
    cleanMessage.includes('aaj') ||
    cleanMessage.includes('today') ||
    cleanMessage.includes('active') ||
    cleanMessage.includes('statistic') ||
    cleanMessage.includes('count') ||
    cleanMessage.includes('district')
  ) {
    const districtSummary = stats.topDistricts?.map(d => `• **${d._id || 'District'}**: ${d.count} detections`).join('\n') || ''
    const reply = `**Live Satellite Monitoring Status & Hotspot Summary:**

• **Total Recorded Detections:** ${stats.total.toLocaleString()}
• **Active Fire Incidents Awaiting Action:** ${stats.active.toLocaleString()}
• **Critical / High Severity Hotspots:** ${stats.high.toLocaleString()}
• **Verified Ground Detections:** ${stats.verified.toLocaleString()}
• **Resolved Cases:** ${stats.resolved.toLocaleString()}

**Top High-Activity Districts:**
${districtSummary}

*Data synchronized with VIIRS & MODIS feeds (simulated demonstration environment).*`

    return res.json({
      reply,
      suggestions: ['View satellite map', 'What are CRM subsidies?', 'How does satellite detect fires?'],
      timestamp: new Date().toISOString(),
      stats
    })
  }

  // 2. Check knowledge base match
  for (const topic of KB_TOPICS) {
    const isMatch = topic.keywords.some(k => cleanMessage.includes(k))
    if (isMatch) {
      return res.json({
        reply: topic.response,
        suggestions: topic.suggestions,
        timestamp: new Date().toISOString()
      })
    }
  }

  // 3. Check for greeting / identity
  if (['hi', 'hello', 'hey', 'namaste', 'kaise ho', 'help', 'kya kar sakte ho'].some(g => cleanMessage.includes(g))) {
    return res.json({
      reply: `**Hello! I am AeroBot, your Satellite Environmental Intelligence Assistant.** 🛰️

I can assist you with:
• **Real-time Fire Hotspot Tracking:** Satellite detections, coordinates, and district reports.
• **Crop Residue Management (CRM):** Government subsidies, machinery (Happy Seeder, Super SMS), and Bio-Decomposers.
• **Satellite Sensor Tech:** VIIRS 375m, MODIS, and Sentinel-2 overpass mechanics.
• **Air Quality & Health:** Regional AQI trends, smoke dispersion, and safety measures.
• **Incident Response:** Reporting protocol, legal regulations, and officer assignments.

What would you like to investigate today?`,
      suggestions: [
        'Show active fire hotspots',
        'Tell me about CRM machinery subsidies',
        'How does satellite detect stubble burning?',
        'Air Quality & smoke advisory'
      ],
      timestamp: new Date().toISOString()
    })
  }

  // 4. Default intelligent response with contextual guidance
  const defaultReply = `I understand you are asking about: "${message}".

As your **Fieldwatch Satellite Assistant**, I monitor agricultural thermal anomalies, crop residue management, and regional air quality. 

Here are the most common things I can assist you with right now:
1. **Fire Hotspots & Active Incidents:** Ask for live counts, high-severity fires, or district-specific data.
2. **CRM Schemes & Machinery Subsidies:** Ask about 50%-80% government subsidies for Happy Seeders, balers, and mulchers.
3. **Satellite Detection Details:** Ask how VIIRS and MODIS infrared sensors track thermal anomalies from space.
4. **Air Quality & Penalties:** Ask about AQI impact or legal compensation regulations under the Air Act.

Feel free to choose a prompt below or ask in your own words (English or Hindi)!`

  return res.json({
    reply: defaultReply,
    suggestions: [
      'Show active fire hotspots',
      'Tell me about CRM subsidies',
      'Satellite detection accuracy',
      'Legal penalties for burning'
    ],
    timestamp: new Date().toISOString()
  })
})

// GET /api/chat/suggestions - Quick query chips for the frontend
router.get('/suggestions', (req, res) => {
  res.json({
    suggestions: [
      '🔥 Active fire hotspots today',
      '🌾 CRM machinery subsidies (50-80%)',
      '🛰️ VIIRS vs MODIS satellite detection',
      '💨 Regional AQI & smoke impact',
      '⚖️ Legal penalties & NGT guidelines',
      '🚜 Alternatives to stubble burning'
    ]
  })
})

// GET /api/chat/insights - Rapid telemetry insights
router.get('/insights', async (req, res) => {
  const stats = await queryDatabaseStats()
  res.json({
    status: 'online',
    assistantName: 'AeroBot AI',
    activeIncidents: stats.active,
    criticalHotspots: stats.high,
    lastSync: new Date().toISOString(),
    satelliteCoverage: 'VIIRS 375m / MODIS 1km / Sentinel-2 SWIR'
  })
})

export default router
