import { Router } from 'express'
import Notification from '../models/Notification.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()
router.use(authenticate)

router.get('/', async (req, res, next) => {
  try {
    const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50).populate('incident', 'incidentId district village')
    res.json({ notifications })
  } catch (error) { next(error) }
})

router.put('/:id/read', async (req, res, next) => {
  try {
    const notification = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { $set: { readAt: new Date() } }, { new: true })
    if (!notification) return res.status(404).json({ message: 'Notification not found.' })
    res.json({ notification })
  } catch (error) { next(error) }
})

export default router
