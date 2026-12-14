import mongoose from 'mongoose'
import AuthSession from '../models/AuthSession.js'
import User from '../models/User.js'
import { AuthConfigurationError, verifyAccessToken } from '../services/auth.service.js'

function sendUnauthorized(response, message = 'Authentication is required.') {
  response.status(401).json({ status: 'error', message })
}

function sendUnavailable(response, error) {
  if (error instanceof AuthConfigurationError) {
    response.status(503).json({ status: 'error', message: error.message })
    return
  }

  console.error(`Authentication verification failed: ${error?.name || 'Error'}.`)
  response.status(500).json({
    status: 'error',
    message: 'Authentication could not be verified at this time.',
  })
}

function getBearerToken(request) {
  const header = request.get('authorization')
  if (!header) return null
  const match = /^Bearer\s+([^\s]+)$/i.exec(header.trim())
  return match?.[1] ?? null
}

export async function authenticate(request, response, next) {
  const token = getBearerToken(request)
  if (!token) {
    sendUnauthorized(response)
    return
  }

  let claims
  try {
    claims = verifyAccessToken(token)
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      sendUnauthorized(response, 'Access token has expired.')
    } else if (error instanceof AuthConfigurationError) {
      sendUnavailable(response, error)
    } else {
      sendUnauthorized(response, 'Access token is invalid.')
    }
    return
  }

  if (
    typeof claims !== 'object' ||
    !mongoose.isObjectIdOrHexString(claims.sub) ||
    !mongoose.isObjectIdOrHexString(claims.sid)
  ) {
    sendUnauthorized(response, 'Access token is invalid.')
    return
  }

  try {
    const user = await User.findById(claims.sub)
    if (!user || user.status !== 'active') {
      sendUnauthorized(response, 'Account is unavailable.')
      return
    }

    const now = new Date()
    const session = await AuthSession.findOne({
      _id: claims.sid,
      userId: user._id,
      revokedAt: null,
      expiresAt: { $gt: now },
    })
    if (
      !session ||
      session.userId.toString() !== user._id.toString() ||
      session.revokedAt ||
      !(session.expiresAt instanceof Date) ||
      session.expiresAt <= now
    ) {
      sendUnauthorized(response, 'Session has expired or been revoked.')
      return
    }

    request.auth = {
      userId: user._id.toString(),
      sessionId: session._id.toString(),
    }
    request.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      status: user.status,
    }
    next()
  } catch (error) {
    sendUnavailable(response, error)
  }
}

export default authenticate
