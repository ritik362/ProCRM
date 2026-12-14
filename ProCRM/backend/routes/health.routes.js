import { Router } from 'express'
import { getDatabaseStatus } from '../config/database.js'

const router = Router()

router.get('/health', (request, response) => {
  response.status(200).json({
    status: 'ok',
    service: 'procrm-api',
    timestamp: new Date().toISOString(),
    database: {
      status: getDatabaseStatus(),
    },
  })
})

export default router
