import mongoose from 'mongoose'
import './env.js'

export async function connectDatabase() {
  const uri = process.env.MONGODB_URI?.trim()

  if (!uri) {
    throw new Error('MONGODB_URI is not configured.')
  }

  await mongoose.connect(uri, {
    dbName: 'procrm',
    serverSelectionTimeoutMS: 5000,
  })
  console.info('Connected to MongoDB database "procrm".')
  return mongoose.connection
}

export function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  }

  return states[mongoose.connection.readyState] || 'unknown'
}
