import { Router } from 'express'
import User from '../models/User.js'
import Incident from '../models/Incident.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'

const router = Router()
router.use(authenticate, requireAdmin)

router.get('/', async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 })
    res.json({ users })
  } catch (error) { next(error) }
})

router.put('/:id', async (req, res, next) => {
  try {
    const updates = {}
    if (req.body.active !== undefined) {
      if (typeof req.body.active !== 'boolean') return res.status(400).json({ message: 'Active must be a boolean.' })
      updates.active = req.body.active
    }
    if (req.body.name !== undefined) {
      if (typeof req.body.name !== 'string' || req.body.name.trim().length < 2 || req.body.name.trim().length > 100) return res.status(400).json({ message: 'Name must be between 2 and 100 characters.' })
      updates.name = req.body.name.trim()
    }
    if (req.body.phone !== undefined) {
      if (typeof req.body.phone !== 'string' || req.body.phone.length > 24) return res.status(400).json({ message: 'Invalid phone number.' })
      updates.phone = req.body.phone.trim()
    }
    if (req.body.role !== undefined) {
      if (!['admin', 'user'].includes(req.body.role)) return res.status(400).json({ message: 'Invalid account role.' })
      updates.role = req.body.role
    }
    const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true }).select('-password')
    if (!user) return res.status(404).json({ message: 'User not found.' })
    res.json({ user })
  } catch (error) { next(error) }
})

router.delete('/:id', async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user._id)) return res.status(400).json({ message: 'You cannot delete your own account.' })
    const user = await User.findByIdAndDelete(req.params.id)
    if (!user) return res.status(404).json({ message: 'User not found.' })
    await Incident.updateMany({ assignedTo: user._id }, { $set: { assignedTo: null, assignedOfficer: 'Unassigned', status: 'Pending Review' } })
    res.json({ message: 'User deleted and assigned incidents returned to review.' })
  } catch (error) { next(error) }
})

export default router
