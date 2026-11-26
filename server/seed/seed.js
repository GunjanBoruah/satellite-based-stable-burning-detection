import 'dotenv/config'
import mongoose from 'mongoose'
import User from '../models/User.js'
import Incident from '../models/Incident.js'

if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required to seed the database.')
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('Set a JWT_SECRET of at least 32 characters before seeding.')
if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 12) throw new Error('Set ADMIN_PASSWORD to a unique password of at least 12 characters.')

const now = Date.now()
const samples = [
  ['FW-261108-001', 30.72, 76.78, 'Patiala', 'Samana', 96, 'High', 'Under Investigation', 'Amandeep Singh', -2],
  ['FW-261108-002', 30.91, 76.39, 'Fatehgarh Sahib', 'Amloh', 88, 'High', 'Pending Review', 'Unassigned', -2],
  ['FW-261107-003', 30.34, 76.45, 'Sangrur', 'Bhawanigarh', 73, 'Medium', 'Assigned', 'Harpreet Kaur', -3],
  ['FW-261107-004', 31.01, 75.79, 'Ludhiana', 'Jagraon', 61, 'Low', 'Detected', 'Unassigned', -3],
  ['FW-261106-005', 30.55, 75.87, 'Moga', 'Bagha Purana', 92, 'High', 'Verified', 'Gurpreet Gill', -4],
  ['FW-261106-006', 30.12, 75.84, 'Bathinda', 'Rampura Phul', 49, 'Low', 'False Alarm', 'Jaspreet Brar', -4],
]

try {
  await mongoose.connect(process.env.MONGODB_URI)
  let admin = await User.findOne({ email: (process.env.ADMIN_EMAIL || 'admin@fieldwatch.local').toLowerCase() })
  if (!admin) admin = await User.create({ name: process.env.ADMIN_NAME || 'Fieldwatch Administrator', email: (process.env.ADMIN_EMAIL || 'admin@fieldwatch.local').toLowerCase(), password: process.env.ADMIN_PASSWORD, role: 'admin' })
  else {
    admin.name = process.env.ADMIN_NAME || admin.name
    admin.role = 'admin'
    admin.password = process.env.ADMIN_PASSWORD
    await admin.save()
  }
  const officers = new Map()
  for (const name of new Set(samples.map(sample => sample[8]).filter(name => name !== 'Unassigned'))) {
    const email = `${name.toLowerCase().replaceAll(' ', '.')}@officer.fieldwatch.local`
    let officer = await User.findOne({ email })
    if (!officer) officer = await User.create({ name, email, password: `Officer-${Math.random().toString(36).slice(2, 14)}-A9`, role: 'user' })
    officers.set(name, officer)
  }
  for (const [incidentId, latitude, longitude, district, village, confidenceScore, severity, status, assignedOfficer, days] of samples) {
    await Incident.updateOne({ incidentId }, { $set: {
      latitude, longitude, district, village, state: 'Punjab', confidenceScore, severity, status, assignedOfficer,
      assignedTo: officers.get(assignedOfficer)?._id || null, detectionDate: new Date(now + days * 86400000),
      satelliteSource: 'Simulated demonstration feed', description: 'Simulated sample incident for project demonstration. Not a real satellite observation.', isSimulated: true,
    } }, { upsert: true, runValidators: true })
  }
  console.log(`Seed complete. Admin account: ${admin.email}. Sample incidents are explicitly flagged as simulated.`)
} finally {
  await mongoose.disconnect()
}
