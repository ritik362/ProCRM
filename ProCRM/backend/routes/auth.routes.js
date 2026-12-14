import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import AuthSession from '../models/AuthSession.js'
import User from '../models/User.js'
import {
  AuthConfigurationError,
  createRefreshToken,
  getRefreshCookieName,
  getRefreshCookieOptions,
  getRefreshTokenExpiry,
  hashPassword,
  hashRefreshToken,
  issueAccessToken,
  toPublicUser,
  validateAccessTokenConfiguration,
  verifyPassword,
} from '../services/auth.service.js'

const router = Router()
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const dummyPasswordHash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

function getRateLimitSettings() {
  const rawWindowMs = Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS || 900000)
  const rawLimit = Number(process.env.AUTH_RATE_LIMIT_MAX || 10)

  return {
    windowMs: Number.isInteger(rawWindowMs) && rawWindowMs >= 1000 ? rawWindowMs : 900000,
    limit: Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 10,
  }
}

function createAuthRateLimiter() {
  return rateLimit({
    ...getRateLimitSettings(),
    standardHeaders: true,
    legacyHeaders: false,
    handler(request, response) {
      response.status(429).json({
        status: 'error',
        message: 'Too many authentication attempts. Please try again later.',
      })
    },
  })
}

export const registerRateLimiter = createAuthRateLimiter()
export const loginRateLimiter = createAuthRateLimiter()
export const refreshRateLimiter = createAuthRateLimiter()
export const logoutRateLimiter = createAuthRateLimiter()

function sendInvalidCredentials(response) {
  response.status(401).json({
    status: 'error',
    message: 'Invalid email or password.',
  })
}

function getRefreshTokenFromRequest(request) {
  const cookieName = getRefreshCookieName()
  const cookieHeader = request.headers.cookie
  if (!cookieHeader) return null

  for (const entry of cookieHeader.split(';')) {
    const separator = entry.indexOf('=')
    if (separator < 0 || entry.slice(0, separator).trim() !== cookieName) continue
    const value = entry.slice(separator + 1).trim()
    try {
      return decodeURIComponent(value) || null
    } catch {
      return null
    }
  }
  return null
}

function setRefreshCookie(response, token, expiresAt) {
  response.cookie(getRefreshCookieName(), token, {
    ...getRefreshCookieOptions(),
    expires: expiresAt,
  })
}

function clearRefreshCookie(response) {
  response.clearCookie(getRefreshCookieName(), getRefreshCookieOptions())
}

function sendSafeAuthError(response, error, fallbackMessage) {
  if (error instanceof AuthConfigurationError) {
    response.status(503).json({ status: 'error', message: error.message })
    return
  }

  if (error?.name === 'ValidationError') {
    response.status(400).json({
      status: 'error',
      message: 'Please check the submitted account details.',
      errors: Object.fromEntries(
        Object.keys(error.errors).map((field) => [field, 'This field is invalid.']),
      ),
    })
    return
  }

  if (error?.code === 11000) {
    response.status(409).json({
      status: 'error',
      message: 'An account with those details could not be created.',
    })
    return
  }

  console.error(`Authentication request failed: ${error?.name || 'Error'}.`)
  response.status(500).json({ status: 'error', message: fallbackMessage })
}

function validateRegistration(body) {
  const errors = {}
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!name || name.length > 120) errors.name = 'Enter a name up to 120 characters.'
  if (!email || email.length > 254 || !emailPattern.test(email)) {
    errors.email = 'Enter a valid email address.'
  }
  const passwordBytes = Buffer.byteLength(password, 'utf8')
  if (password.length < 12 || passwordBytes > 72) {
    errors.password = 'Password must be at least 12 characters and at most 72 bytes.'
  }

  return { errors, name, email, password }
}

function validateLogin(body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''
  return { email, password, valid: Boolean(emailPattern.test(email) && password && Buffer.byteLength(password, 'utf8') <= 72) }
}

async function createSession(userId, token, now = new Date()) {
  return AuthSession.create({
    userId,
    tokenHash: hashRefreshToken(token),
    expiresAt: getRefreshTokenExpiry(now),
  })
}

function sendAuthenticatedResponse(response, user, refreshToken, refreshExpiresAt, accessToken) {
  setRefreshCookie(response, refreshToken, refreshExpiresAt)
  response.status(200).json({
    status: 'success',
    accessToken: accessToken.token,
    tokenType: 'Bearer',
    expiresIn: accessToken.expiresIn,
    user: toPublicUser(user),
  })
}

router.post('/auth/register', registerRateLimiter, async (request, response) => {
  const { errors, name, email, password } = validateRegistration(request.body ?? {})
  if (Object.keys(errors).length) {
    response.status(400).json({ status: 'error', message: 'Please check the submitted account details.', errors })
    return
  }

  try {
    const user = await User.create({ name, email, passwordHash: await hashPassword(password) })
    response.status(201).json({ status: 'success', user: toPublicUser(user) })
  } catch (error) {
    sendSafeAuthError(response, error, 'Unable to register this account at this time.')
  }
})

router.post('/auth/login', loginRateLimiter, async (request, response) => {
  const { email, password, valid } = validateLogin(request.body ?? {})
  if (!valid) {
    await verifyPassword(password || 'invalid-login-input', dummyPasswordHash)
    sendInvalidCredentials(response)
    return
  }

  try {
    const user = await User.findOne({ email }).select('+passwordHash')
    const passwordMatches = await verifyPassword(password, user?.passwordHash || dummyPasswordHash)
    if (!user || user.status !== 'active' || !passwordMatches) {
      sendInvalidCredentials(response)
      return
    }

    validateAccessTokenConfiguration()
    const refreshToken = createRefreshToken()
    const session = await createSession(user._id, refreshToken)
    const accessToken = issueAccessToken(user, session._id)
    sendAuthenticatedResponse(response, user, refreshToken, session.expiresAt, accessToken)
  } catch (error) {
    sendSafeAuthError(response, error, 'Unable to sign in at this time.')
  }
})

router.post('/auth/refresh', refreshRateLimiter, async (request, response) => {
  const refreshToken = getRefreshTokenFromRequest(request)
  if (!refreshToken || !/^[A-Za-z0-9_-]{40,60}$/.test(refreshToken)) {
    clearRefreshCookie(response)
    sendInvalidCredentials(response)
    return
  }

  const now = new Date()
  const tokenHash = hashRefreshToken(refreshToken)

  try {
    const session = await AuthSession.findOne({ tokenHash }).select('+tokenHash')
    if (!session) {
      clearRefreshCookie(response)
      sendInvalidCredentials(response)
      return
    }

    if (session.revokedAt) {
      await AuthSession.updateMany(
        { userId: session.userId, revokedAt: null },
        { $set: { revokedAt: now } },
      )
      clearRefreshCookie(response)
      sendInvalidCredentials(response)
      return
    }

    if (session.expiresAt <= now) {
      await AuthSession.findOneAndUpdate(
        { _id: session._id, revokedAt: null },
        { $set: { revokedAt: now } },
      )
      clearRefreshCookie(response)
      sendInvalidCredentials(response)
      return
    }

    const user = await User.findById(session.userId)
    if (!user || user.status !== 'active') {
      await AuthSession.findOneAndUpdate(
        { _id: session._id, revokedAt: null },
        { $set: { revokedAt: now } },
      )
      clearRefreshCookie(response)
      sendInvalidCredentials(response)
      return
    }

    validateAccessTokenConfiguration()
    const nextToken = createRefreshToken()
    const nextSession = await createSession(user._id, nextToken, now)
    const accessToken = issueAccessToken(user, nextSession._id)
    const consumedSession = await AuthSession.findOneAndUpdate(
      { _id: session._id, tokenHash, revokedAt: null, expiresAt: { $gt: now } },
      { $set: { revokedAt: now, rotatedToSessionId: nextSession._id } },
      { returnDocument: 'after' },
    )

    if (!consumedSession) {
      await AuthSession.deleteOne({ _id: nextSession._id })
      clearRefreshCookie(response)
      sendInvalidCredentials(response)
      return
    }

    setRefreshCookie(response, nextToken, nextSession.expiresAt)
    response.status(200).json({
      status: 'success',
      accessToken: accessToken.token,
      tokenType: 'Bearer',
      expiresIn: accessToken.expiresIn,
      user: toPublicUser(user),
    })
  } catch (error) {
    sendSafeAuthError(response, error, 'Unable to refresh this session at this time.')
  }
})

router.post('/auth/logout', logoutRateLimiter, async (request, response) => {
  const refreshToken = getRefreshTokenFromRequest(request)
  try {
    if (refreshToken && /^[A-Za-z0-9_-]{40,60}$/.test(refreshToken)) {
      await AuthSession.findOneAndUpdate(
        { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      )
    }
    clearRefreshCookie(response)
    response.status(204).end()
  } catch (error) {
    sendSafeAuthError(response, error, 'Unable to sign out at this time.')
  }
})

export default router
