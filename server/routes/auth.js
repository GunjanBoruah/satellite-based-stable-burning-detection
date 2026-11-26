import { Router } from 'express'
import jwt from 'jsonwebtoken'
import User from '../models/User.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()
const publicUser = user => ({ _id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role, active: user.active, createdAt: user.createdAt })
const tokenFor = user => jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' })

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone = '', password } = req.body
    if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100) return res.status(400).json({ message: 'Name must be between 2 and 100 characters.' })
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'A valid email address is required.' })
    if (typeof password !== 'string' || password.length < 8 || password.length > 128) return res.status(400).json({ message: 'Password must be between 8 and 128 characters.' })
    if (typeof phone !== 'string' || phone.length > 24) return res.status(400).json({ message: 'Invalid phone number.' })
    if (await User.exists({ email: email.toLowerCase().trim() })) return res.status(409).json({ message: 'An account with this email already exists.' })
    const user = await User.create({ name: name.trim(), email: email.trim().toLowerCase(), phone: phone.trim(), password, role: 'user' })
    res.status(201).json({ token: tokenFor(user), user: publicUser(user) })
  } catch (error) { next(error) }
})

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body
    if (typeof email !== 'string' || typeof password !== 'string') return res.status(400).json({ message: 'Email and password are required.' })
    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password')
    if (!user || !user.active || !(await user.comparePassword(password))) return res.status(401).json({ message: 'Invalid email or password.' })
    res.json({ token: tokenFor(user), user: publicUser(user) })
  } catch (error) { next(error) }
})

router.get('/profile', authenticate, (req, res) => res.json({ user: publicUser(req.user) }))
router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const { name, phone } = req.body
    if (name !== undefined && (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100)) return res.status(400).json({ message: 'Name must be between 2 and 100 characters.' })
    if (phone !== undefined && (typeof phone !== 'string' || phone.length > 24)) return res.status(400).json({ message: 'Invalid phone number.' })
    if (name !== undefined) req.user.name = name.trim()
    if (phone !== undefined) req.user.phone = phone.trim()
    await req.user.save()
    res.json({ user: publicUser(req.user) })
  } catch (error) { next(error) }
})

export default router
