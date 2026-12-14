import './config/env.js'
import app from './app.js'
import { connectDatabase } from './config/database.js'

const port = Number(process.env.PORT || 5000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port between 1 and 65535.')
}

async function startServer() {
  await connectDatabase()

  app.listen(port, () => {
    console.log(`ProCRM API listening on port ${port}.`)
  })
}

startServer().catch((error) => {
  if (error.message === 'MONGODB_URI is not configured.') {
    console.error('Backend startup failed: set MONGODB_URI in backend/.env.')
  } else {
    console.error('Backend startup failed: MongoDB connection failed. Check the Atlas URI, database user, IP access list, and network access.')
  }
  process.exitCode = 1
})
