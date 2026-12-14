import './config/env.js'
import cors from 'cors'
import express from 'express'
import errorHandler from './middleware/errorHandler.js'
import notFound from './middleware/notFound.js'
import authRouter from './routes/auth.routes.js'
import customersRouter from './routes/customers.routes.js'
import contactsRouter from './routes/contacts.routes.js'
import healthRouter from './routes/health.routes.js'
import leadsRouter from './routes/leads.routes.js'
import tasksRouter from './routes/tasks.routes.js'

const app = express()
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(cors({ origin: allowedOrigins }))
app.use(express.json({ limit: '1mb' }))
app.use('/api', authRouter)
app.use('/api', healthRouter)
app.use('/api', leadsRouter)
app.use('/api', customersRouter)
app.use('/api', contactsRouter)
app.use('/api', tasksRouter)
app.use(notFound)
app.use(errorHandler)

export default app
