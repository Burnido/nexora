import express, { Express, Request, Response, NextFunction } from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import authRoutes from './routes/auth.routes'
import taskRoutes from './routes/task.routes'
import aiRoutes from './routes/ai.routes'
import healthRoutes from './routes/health.routes'
import gamesRoutes from './routes/games.routes'
import mlRoutes from './routes/ml.routes'
import readingProgressRoutes from './routes/reading-progress.routes'
import dyscalculiaRoutes from './routes/dyscalculia.routes'
import adhdRoutes from './routes/adhd.routes'
import therapistsRoutes from './routes/therapists.routes'

dotenv.config()

const app: Express = express()
const PORT = process.env.PORT || 5000

// Middleware
const corsOptions = {
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Learner-Access-Token'],
}

app.use(cors(corsOptions))
app.options('*', cors(corsOptions))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// Request timeout middleware - set 30 second timeout for all requests
app.use((req: Request, res: Response, next: NextFunction) => {
  req.setTimeout(30000)
  res.setTimeout(30000)
  next()
})

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`${req.method} ${req.path}`)
  next()
})

// Routes
app.use('/api/health', healthRoutes)
app.use('/api/auth', authRoutes)
app.use('/api/tasks', taskRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/games', gamesRoutes)
app.use('/api', mlRoutes)
app.use('/api/reading-progress', readingProgressRoutes)
app.use('/api/dyscalculia', dyscalculiaRoutes)
app.use('/api/adhd', adhdRoutes)
app.use('/api/therapists', therapistsRoutes)

// Error handling middleware
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error(err.stack)
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
  })
})

// 404 handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    error: 'Route not found',
  })
})

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`)
  console.log(`📡 Environment: ${process.env.NODE_ENV || 'development'}`)
})

export default app
