import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  incident: { type: mongoose.Schema.Types.ObjectId, ref: 'Incident', default: null },
  message: { type: String, required: true, maxlength: 500 },
  kind: { type: String, enum: ['assignment', 'incident', 'system'], default: 'system' },
  readAt: { type: Date, default: null },
}, { timestamps: true })

export default mongoose.model('Notification', notificationSchema)
