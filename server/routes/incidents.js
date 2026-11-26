import { Router } from 'express'
import Incident from '../models/Incident.js'
import Notification from '../models/Notification.js'
import User from '../models/User.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'

const router = Router()
const statuses = ['Detected', 'Pending Review', 'Assigned', 'Under Investigation', 'Verified', 'False Alarm', 'Resolved']
const officerStatuses = ['Under Investigation', 'Verified', 'False Alarm', 'Resolved']
const fields = ['latitude', 'longitude', 'state', 'district', 'village', 'confidenceScore', 'severity', 'satelliteSource', 'description', 'detectionDate', 'investigationNotes', 'status']

router.use(authenticate)

router.get('/', async (req, res, next) => {
  try {
    const filter = {}
    if (req.user.role !== 'admin' || req.query.assignedTo === 'me') filter.assignedTo = req.user._id
    if (req.query.district) filter.district = new RegExp(`^${escapeRegex(req.query.district)}$`, 'i')
    if (req.query.status && statuses.includes(req.query.status)) filter.status = req.query.status
    if (req.query.severity && ['High', 'Medium', 'Low'].includes(req.query.severity)) filter.severity = req.query.severity
    if (req.query.from || req.query.to) {
      filter.detectionDate = {}
      if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) filter.detectionDate.$gte = new Date(req.query.from)
      if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) filter.detectionDate.$lte = new Date(req.query.to)
    }
    if (req.query.search) filter.$or = ['incidentId', 'district', 'village'].map(key => ({ [key]: new RegExp(escapeRegex(String(req.query.search).slice(0, 100)), 'i') }))
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 100))
    const [incidents, total] = await Promise.all([Incident.find(filter).sort({ detectionDate: -1 }).skip((page - 1) * limit).limit(limit).populate('assignedTo', 'name email'), Incident.countDocuments(filter)])
    res.json({ incidents, total, page, pages: Math.ceil(total / limit) })
  } catch (error) { next(error) }
})

router.post('/', async (req, res, next) => {
  try {
    const body = req.body
    if (typeof body.description !== 'string' || !body.description.trim() || body.description.length > 2000) return res.status(400).json({ message: 'A description of up to 2,000 characters is required.' })
    const incident = await Incident.create({ ...pick(body, fields), reportedBy: req.user._id, status: req.user.role === 'admin' ? body.status : 'Pending Review' })
    res.status(201).json({ incident })
  } catch (error) { next(error) }
})

router.get('/:id', async (req, res, next) => {
  try {
    const incident = await Incident.findById(req.params.id).populate('assignedTo', 'name email')
    if (!incident) return res.status(404).json({ message: 'Incident not found.' })
    if (req.user.role !== 'admin' && String(incident.assignedTo?._id) !== String(req.user._id) && String(incident.reportedBy) !== String(req.user._id)) return res.status(403).json({ message: 'You do not have access to this incident.' })
    res.json({ incident })
  } catch (error) { next(error) }
})

router.put('/:id', requireAdmin, async (req, res, next) => {
  try {
    const updates = pick(req.body, fields)
    if (updates.status && !statuses.includes(updates.status)) return res.status(400).json({ message: 'Invalid incident status.' })
    const incident = await Incident.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true })
    if (!incident) return res.status(404).json({ message: 'Incident not found.' })
    res.json({ incident })
  } catch (error) { next(error) }
})

router.delete('/:id', requireAdmin, async (req, res, next) => {
  try {
    const incident = await Incident.findByIdAndDelete(req.params.id)
    if (!incident) return res.status(404).json({ message: 'Incident not found.' })
    res.json({ message: 'Incident deleted.' })
  } catch (error) { next(error) }
})

router.post('/:id/assign', requireAdmin, async (req, res, next) => {
  try {
    const { userId } = req.body
    const user = await User.findOne({ _id: userId, active: true })
    if (!user) return res.status(400).json({ message: 'A valid active officer is required.' })
    const incident = await Incident.findByIdAndUpdate(req.params.id, { assignedTo: user._id, assignedOfficer: user.name, status: 'Assigned' }, { new: true, runValidators: true }).populate('assignedTo', 'name email')
    if (!incident) return res.status(404).json({ message: 'Incident not found.' })
    await Notification.create({ user: user._id, incident: incident._id, kind: 'assignment', message: `Incident ${incident.incidentId} in ${incident.district} has been assigned to you.` })
    res.json({ incident })
  } catch (error) { next(error) }
})

router.put('/:id/status', async (req, res, next) => {
  try {
    const { status, investigationNotes } = req.body
    if (!statuses.includes(status)) return res.status(400).json({ message: 'Invalid incident status.' })
    if (req.user.role !== 'admin' && !officerStatuses.includes(status)) return res.status(403).json({ message: 'Officers can only move assigned incidents into investigation, verified, false alarm, or resolved states.' })
    const incident = await Incident.findById(req.params.id)
    if (!incident) return res.status(404).json({ message: 'Incident not found.' })
    if (req.user.role !== 'admin' && String(incident.assignedTo) !== String(req.user._id)) return res.status(403).json({ message: 'Only administrators or the assigned officer can update this incident.' })
    incident.status = status
    if (investigationNotes !== undefined) {
      if (typeof investigationNotes !== 'string' || investigationNotes.length > 10000) return res.status(400).json({ message: 'Investigation notes must not exceed 10,000 characters.' })
      incident.investigationNotes = investigationNotes
    }
    await incident.save()
    res.json({ incident })
  } catch (error) { next(error) }
})

function pick(source, keys) {
  return Object.fromEntries(keys.filter(key => source[key] !== undefined).map(key => [key, source[key]]))
}
function escapeRegex(value) { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') }

export default router
