import mongoose from 'mongoose'

const reportSchema = new mongoose.Schema({
  incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', required: true },
  incidentId: { type: String, required: true },
  submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  summary: { type: String, required: true, trim: true, maxlength: 500 },
  findings: { type: String, required: true, trim: true, maxlength: 10000 },
  imageUrls: { type: [String], default: [] },
  status: { type: String, enum: ['Submitted', 'Under Review', 'Approved', 'Rejected'], default: 'Submitted', index: true },
  reviewNotes: { type: String, trim: true, maxlength: 3000, default: '' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  reviewedAt: { type: Date, default: null },
}, { timestamps: true })

export default mongoose.model('Report', reportSchema)
