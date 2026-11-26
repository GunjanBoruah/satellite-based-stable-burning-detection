import 'dotenv/config'
import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import authRoutes from './routes/auth.js'
import incidentRoutes from './routes/incidents.js'
import reportRoutes from './routes/reports.js'
import userRoutes from './routes/users.js'
import notificationRoutes from './routes/notifications.js'
import chatbotRoutes from './routes/chatbot.js'
import satelliteRoutes from './routes/satellite.js'
import { errorHandler, notFound } from './middleware/errors.js'

const required = ['MONGODB_URI', 'JWT_SECRET']
const missing = required.filter(key => !process.env[key])
if (missing.length) {
  console.error(`Missing required environment variables: ${missing.join(', ')}`)
  process.exit(1)
}
if (process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET must be at least 32 characters.')
  process.exit(1)
}

const app = express()
app.disable('x-powered-by')
app.use(helmet())
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(',').map(origin => origin.trim()) || 'http://localhost:5173' }))
app.use(express.json({ limit: '1mb' }))
app.use('/uploads', express.static(path.join(path.dirname(fileURLToPath(import.meta.url)), 'uploads'), { fallthrough: false, maxAge: '1d' }))
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false }))
app.get('/api/health', (req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))
app.use('/api/auth', authRoutes)
app.use('/api/incidents', incidentRoutes)
app.use('/api/reports', reportRoutes)
app.use('/api/users', userRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/satellite', rateLimit({ windowMs: 10 * 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false }), satelliteRoutes)
app.use('/api/chat', chatbotRoutes)
app.use('/api/chatbot', chatbotRoutes)
app.use(notFound)
app.use(errorHandler)

const port = Number(process.env.PORT) || 5000
await mongoose.connect(process.env.MONGODB_URI)
app.listen(port, () => console.log(`Fieldwatch API listening on http://localhost:${port}`))
