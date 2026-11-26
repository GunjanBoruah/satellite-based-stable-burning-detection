import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import multer from 'multer'
import Incident from '../models/Incident.js'
import Report from '../models/Report.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter(req, file, done) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) return done(new Error('Only JPEG, PNG, and WebP image files are accepted.'))
    done(null, true)
  },
})
const uploadPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'uploads')
const extensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }
router.use(authenticate)

router.post('/', handleUpload, async (req, res, next) => {
  try {
    const { incidentId, summary, findings } = req.body
    if (typeof incidentId !== 'string' || typeof summary !== 'string' || !summary.trim() || summary.length > 500 || typeof findings !== 'string' || !findings.trim() || findings.length > 10000) return res.status(400).json({ message: 'A valid incident, summary, and findings are required.' })
    const incident = await Incident.findOne({ $or: [{ incidentId }, { _id: isObjectId(incidentId) ? incidentId : null }] })
    if (!incident) return res.status(404).json({ message: 'Incident not found.' })
    if (req.user.role !== 'admin' && String(incident.assignedTo) !== String(req.user._id)) return res.status(403).json({ message: 'Only the assigned officer can report on this incident.' })
    await mkdir(uploadPath, { recursive: true })
    const imageUrls = []
    for (const file of req.files || []) {
      const filename = `${randomUUID()}${extensions[file.mimetype]}`
      await writeFile(path.join(uploadPath, filename), file.buffer, { flag: 'wx' })
      imageUrls.push(`/uploads/${filename}`)
    }
    const report = await Report.create({ incident: incident._id, incidentId: incident.incidentId, submittedBy: req.user._id, summary: summary.trim(), findings: findings.trim(), imageUrls })
    incident.investigationNotes = [incident.investigationNotes, `${new Date().toISOString()} — ${summary.trim()}: ${findings.trim()}`].filter(Boolean).join('\n')
    if (incident.status === 'Assigned') incident.status = 'Under Investigation'
    await incident.save()
    res.status(201).json({ report })
  } catch (error) { next(error) }
})


router.put('/:id', async (req, res, next) => {
  try {
    const { summary, findings } = req.body
    if (typeof summary !== 'string' || !summary.trim() || summary.length > 500 ||
        typeof findings !== 'string' || !findings.trim() || findings.length > 10000) {
      return res.status(400).json({ message: 'A valid summary and findings are required.' })
    }
    const report = await Report.findById(req.params.id)
    if (!report) return res.status(404).json({ message: 'Report not found.' })
    if (req.user.role !== 'admin' && String(report.submittedBy) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You cannot edit this report.' })
    }
    if (report.status === 'Approved' || report.status === 'Rejected') {
      return res.status(409).json({ message: 'Reviewed reports cannot be edited.' })
    }
    report.summary = summary.trim()
    report.findings = findings.trim()
    await report.save()
    res.json({ report })
  } catch (error) { next(error) }
})

router.put('/:id/review', requireAdmin, async (req, res, next) => {
  try {
    const { status, reviewNotes = '' } = req.body
    if (!['Under Review', 'Approved', 'Rejected'].includes(status) ||
        typeof reviewNotes !== 'string' || reviewNotes.length > 3000) {
      return res.status(400).json({ message: 'A valid review status and notes are required.' })
    }
    const report = await Report.findById(req.params.id)
    if (!report) return res.status(404).json({ message: 'Report not found.' })
    report.status = status
    report.reviewNotes = reviewNotes.trim()
    report.reviewedBy = req.user._id
    report.reviewedAt = new Date()
    await report.save()
    res.json({ report })
  } catch (error) { next(error) }
})

router.get('/', async (req, res, next) => {
  try {
    const filter = req.user.role === 'admin' ? {} : { submittedBy: req.user._id }
    const reports = await Report.find(filter).sort({ createdAt: -1 }).populate('submittedBy', 'name email').populate('incident', 'district village status')
    res.json({ reports })
  } catch (error) { next(error) }
})

function isObjectId(value) { return /^[a-f\d]{24}$/i.test(value) }
function handleUpload(req, res, next) {
  upload.array('images', 5)(req, res, error => {
    if (!error) return next()
    if (error instanceof multer.MulterError) return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ message: error.code === 'LIMIT_FILE_SIZE' ? 'Each image must be 5 MB or smaller.' : 'Upload up to 5 images per report.' })
    res.status(400).json({ message: error.message })
  })
}
export default router
