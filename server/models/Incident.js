import mongoose from 'mongoose'

const incidentSchema = new mongoose.Schema({
  incidentId: { type: String, unique: true, index: true },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  state: { type: String, required: true, trim: true },
  district: { type: String, required: true, trim: true, index: true },
  village: { type: String, required: true, trim: true },
  detectionDate: { type: Date, default: Date.now, index: true },
  confidenceScore: { type: Number, min: 0, max: 100, default: 70 },
  severity: { type: String, enum: ['High', 'Medium', 'Low'], default: 'Medium', index: true },
  satelliteSource: { type: String, trim: true, default: 'Officer report' },
  description: { type: String, required: true, trim: true, maxlength: 2000 },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  assignedOfficer: { type: String, default: 'Unassigned' },
  investigationNotes: { type: String, default: '', maxlength: 10000 },
  status: { type: String, enum: ['Detected', 'Pending Review', 'Assigned', 'Under Investigation', 'Verified', 'False Alarm', 'Resolved'], default: 'Detected', index: true },
  reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  isSimulated: { type: Boolean, default: false },
}, { timestamps: true })

incidentSchema.pre('validate', function setIncidentId() {
  if (!this.incidentId) this.incidentId = `FW-${Date.now().toString().slice(-8)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`
})

export default mongoose.model('Incident', incidentSchema)
