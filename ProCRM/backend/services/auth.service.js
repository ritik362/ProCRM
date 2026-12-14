import { createHash, randomBytes } from 'node:crypto'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'

const JWT_ISSUER = 'procrm-api'
const JWT_AUDIENCE = 'procrm-client'

export class AuthConfigurationError extends Error {
  constructor() {
    super('Authentication is temporarily unavailable.')
    this.name = 'AuthConfigurationError'
  }
}

function getJwtSecret() {
  const secret = process.env.JWT_ACCESS_SECRET
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new AuthConfigurationError()
  }
  return secret
}

export function getAccessTokenLifetimeSeconds() {
  const value = process.env.JWT_ACCESS_TTL_SECONDS
  const seconds = value === undefined ? 900 : Number(value)
  if (!Number.isInteger(seconds) || seconds < 60 || seconds > 3600) {
    throw new AuthConfigurationError()
  }
  return seconds
}

export function validateAccessTokenConfiguration() {
  getJwtSecret()
  return getAccessTokenLifetimeSeconds()
}

export function getRefreshTokenLifetimeDays() {
  const value = process.env.AUTH_REFRESH_TTL_DAYS
  const days = value === undefined ? 30 : Number(value)
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    throw new AuthConfigurationError()
  }
  return days
}

function getBcryptRounds() {
  const value = process.env.AUTH_BCRYPT_ROUNDS
  const rounds = value === undefined ? 12 : Number(value)
  if (!Number.isInteger(rounds) || rounds < 10 || rounds > 15) {
    throw new AuthConfigurationError()
  }
  return rounds
}

export async function hashPassword(password) {
  return bcrypt.hash(password, getBcryptRounds())
}

export async function verifyPassword(password, passwordHash) {
  try {
    return await bcrypt.compare(password, passwordHash)
  } catch {
    return false
  }
}

export function issueAccessToken(user, sessionId) {
  if (!sessionId) {
    throw new TypeError('An active session is required to issue an access token.')
  }
  const expiresIn = getAccessTokenLifetimeSeconds()
  const token = jwt.sign(
    { sub: user._id.toString(), sid: sessionId.toString() },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      audience: JWT_AUDIENCE,
      expiresIn,
      issuer: JWT_ISSUER,
    },
  )

  return { token, expiresIn }
}

export function verifyAccessToken(token, options = {}) {
  return jwt.verify(token, getJwtSecret(), {
    algorithms: ['HS256'],
    audience: JWT_AUDIENCE,
    issuer: JWT_ISSUER,
    ...options,
  })
}

export function createRefreshToken() {
  return randomBytes(32).toString('base64url')
}

export function hashRefreshToken(token) {
  return createHash('sha256').update(token, 'utf8').digest('hex')
}

export function getRefreshTokenExpiry(now = new Date()) {
  const expiresAt = new Date(now)
  expiresAt.setUTCDate(expiresAt.getUTCDate() + getRefreshTokenLifetimeDays())
  return expiresAt
}

export function toPublicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    status: user.status,
  }
}

export function getRefreshCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production'
  const configuredSecure = process.env.AUTH_COOKIE_SECURE
  const sameSite = process.env.AUTH_COOKIE_SAME_SITE || 'lax'
  const validSameSite = ['strict', 'lax', 'none'].includes(sameSite.toLowerCase())
    ? sameSite.toLowerCase()
    : 'lax'
  const secure = isProduction || configuredSecure === 'true' || validSameSite === 'none'

  return {
    httpOnly: true,
    secure,
    sameSite: validSameSite,
    path: '/api/auth',
  }
}

export function getRefreshCookieName() {
  return process.env.AUTH_REFRESH_COOKIE_NAME || 'procrm_refresh'
}
