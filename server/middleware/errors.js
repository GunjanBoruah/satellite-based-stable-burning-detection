export function notFound(req, res) {
  res.status(404).json({ message: 'API route not found.' })
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error.name === 'ValidationError') return res.status(400).json({ message: error.message })
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid record identifier.' })
  if (error.code === 11000) return res.status(409).json({ message: 'A record with that value already exists.' })
  console.error(error)
  res.status(500).json({ message: 'An unexpected server error occurred.' })
}
