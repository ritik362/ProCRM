import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import test from 'node:test'
import app from '../app.js'
import AuthSession from '../models/AuthSession.js'
import User from '../models/User.js'
import { registerRateLimiter } from '../routes/auth.routes.js'
import { issueAccessToken, verifyAccessToken } from '../services/auth.service.js'

const testSecret = 'not-a-real-secret-for-procrm-auth-tests-only-0000000000'
const password = 'ThisIsATestPassword-2026'
let validPasswordHash

test.before(async () => {
  process.env.JWT_ACCESS_SECRET = testSecret
  process.env.JWT_ACCESS_TTL_SECONDS = '900'
  process.env.AUTH_BCRYPT_ROUNDS = '10'
  validPasswordHash = await bcrypt.hash(password, 10)
})

function startTestServer(context) {
  const server = app.listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  return once(server, 'listening').then(() => `http://127.0.0.1:${server.address().port}`)
}

function makeUser(overrides = {}) {
  return new User({
    _id: new mongoose.Types.ObjectId(),
    name: 'Ritik Sharma',
    email: 'ritik@example.test',
    passwordHash: validPasswordHash,
    status: 'active',
    ...overrides,
  })
}

function stubUserCreate(context, handler) {
  const original = User.create
  User.create = handler
  context.after(() => { User.create = original })
}

function stubUserFindOne(context, handler) {
  const original = User.findOne
  User.findOne = handler
  context.after(() => { User.findOne = original })
}

function stubSessionCreate(context, handler) {
  const original = AuthSession.create
  AuthSession.create = handler
  context.after(() => { AuthSession.create = original })
}

async function postJson(baseUrl, path, body, headers = {}) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })
}

test('POST /api/auth/register normalizes email and stores only a bcrypt hash', async (context) => {
  let savedInput
  stubUserCreate(context, async (input) => {
    savedInput = input
    return makeUser(input)
  })

  const baseUrl = await startTestServer(context)
  const response = await postJson(baseUrl, '/api/auth/register', {
    name: '  New User  ',
    email: '  NEW.USER@Example.test ',
    password,
  })
  const body = await response.json()

  assert.equal(response.status, 201)
  assert.equal(savedInput.name, 'New User')
  assert.equal(savedInput.email, 'new.user@example.test')
  assert.equal(await bcrypt.compare(password, savedInput.passwordHash), true)
  assert.equal(Object.hasOwn(savedInput, 'password'), false)
  assert.equal(body.user.email, 'new.user@example.test')
  assert.equal(Object.hasOwn(body.user, 'passwordHash'), false)
  assert.equal(Object.hasOwn(body, 'accessToken'), false)
  assert.equal(response.headers.get('set-cookie'), null)
})

test('POST /api/auth/register validates input and safely handles duplicate emails', async (context) => {
  let createCalls = 0
  stubUserCreate(context, async () => {
    createCalls += 1
    const error = new Error('duplicate email index detail')
    error.code = 11000
    throw error
  })

  const baseUrl = await startTestServer(context)
  const invalid = await postJson(baseUrl, '/api/auth/register', {
    name: '', email: 'invalid', password: 'short',
  })
  assert.equal(invalid.status, 400)
  const invalidBody = await invalid.json()
  assert.equal(Object.hasOwn(invalidBody, 'password'), false)
  assert.equal(createCalls, 0)

  const duplicate = await postJson(baseUrl, '/api/auth/register', {
    name: 'New User', email: 'duplicate@example.test', password,
  })
  assert.equal(duplicate.status, 409)
  assert.deepEqual(await duplicate.json(), {
    status: 'error',
    message: 'An account with those details could not be created.',
  })
})

test('POST /api/auth/login issues a short-lived JWT and an HttpOnly refresh cookie', async (context) => {
  const user = makeUser()
  let lookup
  stubUserFindOne(context, (filter) => {
    lookup = filter
    return { select: async (fields) => {
      assert.equal(fields, '+passwordHash')
      return user
    } }
  })

  let savedSession
  stubSessionCreate(context, async (input) => {
    savedSession = new AuthSession(input)
    return savedSession
  })

  const baseUrl = await startTestServer(context)
  const response = await postJson(baseUrl, '/api/auth/login', {
    email: ' RITIK@EXAMPLE.TEST ', password,
  })
  const body = await response.json()
  const cookie = response.headers.get('set-cookie')

  assert.equal(response.status, 200)
  assert.deepEqual(lookup, { email: 'ritik@example.test' })
  assert.equal(body.tokenType, 'Bearer')
  assert.equal(body.expiresIn, 900)
  assert.equal(body.user.email, user.email)
  assert.equal(Object.hasOwn(body.user, 'passwordHash'), false)
  assert.match(cookie, /HttpOnly/i)
  assert.match(cookie, /Path=\/api\/auth/i)
  assert.equal(savedSession.tokenHash.length, 64)
  assert.equal(cookie.includes(savedSession.tokenHash), false)
  assert.equal(cookie.includes(body.accessToken), false)
  assert.equal(verifyAccessToken(body.accessToken).sub, user._id.toString())
  assert.equal(verifyAccessToken(body.accessToken).sid, savedSession._id.toString())
})

test('POST /api/auth/login gives the same safe error for unknown users and bad passwords', async (context) => {
  const baseUrl = await startTestServer(context)
  stubUserFindOne(context, () => ({ select: async () => null }))

  const unknown = await postJson(baseUrl, '/api/auth/login', {
    email: 'missing@example.test', password,
  })
  const unknownBody = await unknown.json()
  assert.equal(unknown.status, 401)

  const user = makeUser()
  stubUserFindOne(context, () => ({ select: async () => user }))
  const incorrect = await postJson(baseUrl, '/api/auth/login', {
    email: user.email, password: 'WrongPassword-2026',
  })
  const incorrectBody = await incorrect.json()
  assert.equal(incorrect.status, 401)
  assert.deepEqual(incorrectBody, unknownBody)
})

test('access JWT expiry is enforced by verification', async () => {
  const { token } = issueAccessToken(makeUser(), new mongoose.Types.ObjectId())
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))

  assert.throws(
    () => verifyAccessToken(token, { clockTimestamp: payload.exp + 1 }),
    (error) => error.name === 'TokenExpiredError',
  )
})

test('login fails safely without a JWT secret and does not create a refresh session', async (context) => {
  const previousSecret = process.env.JWT_ACCESS_SECRET
  delete process.env.JWT_ACCESS_SECRET
  context.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_ACCESS_SECRET
    else process.env.JWT_ACCESS_SECRET = previousSecret
  })

  const user = makeUser()
  stubUserFindOne(context, () => ({ select: async () => user }))
  let sessionCreateCalled = false
  stubSessionCreate(context, async () => {
    sessionCreateCalled = true
    throw new Error('must not create a session')
  })

  const baseUrl = await startTestServer(context)
  const response = await postJson(baseUrl, '/api/auth/login', { email: user.email, password })

  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    status: 'error',
    message: 'Authentication is temporarily unavailable.',
  })
  assert.equal(sessionCreateCalled, false)
})

test('refresh rotates the session hash and rejects expired sessions', async (context) => {
  const user = makeUser()
  const oldToken = 'r'.repeat(43)
  const oldSession = new AuthSession({
    _id: new mongoose.Types.ObjectId(),
    userId: user._id,
    tokenHash: createHash('sha256').update(oldToken).digest('hex'),
    expiresAt: new Date(Date.now() + 60_000),
  })
  const originalFindOne = AuthSession.findOne
  AuthSession.findOne = () => ({ select: async () => oldSession })
  context.after(() => { AuthSession.findOne = originalFindOne })

  const originalFindById = User.findById
  User.findById = async () => user
  context.after(() => { User.findById = originalFindById })

  let nextSession
  stubSessionCreate(context, async (input) => {
    nextSession = new AuthSession(input)
    return nextSession
  })

  const originalFindOneAndUpdate = AuthSession.findOneAndUpdate
  AuthSession.findOneAndUpdate = async (filter, update) => {
    assert.equal(filter.tokenHash, oldSession.tokenHash)
    oldSession.revokedAt = update.$set.revokedAt
    oldSession.rotatedToSessionId = update.$set.rotatedToSessionId
    return oldSession
  }
  context.after(() => { AuthSession.findOneAndUpdate = originalFindOneAndUpdate })

  const baseUrl = await startTestServer(context)
  const response = await postJson(baseUrl, '/api/auth/refresh', {}, {
    Cookie: `procrm_refresh=${oldToken}`,
  })
  const body = await response.json()
  const cookie = response.headers.get('set-cookie')
  const nextToken = /procrm_refresh=([^;]+)/.exec(cookie)?.[1]

  assert.equal(response.status, 200)
  assert.ok(oldSession.revokedAt)
  assert.equal(oldSession.rotatedToSessionId.toString(), nextSession._id.toString())
  assert.ok(nextToken)
  assert.notEqual(nextToken, oldToken)
  assert.equal(nextSession.tokenHash, createHash('sha256').update(nextToken).digest('hex'))
  assert.equal(nextSession.tokenHash.includes(nextToken), false)
  assert.equal(body.user.id, user._id.toString())
  assert.equal(Object.hasOwn(body, 'refreshToken'), false)

  const expiredSession = new AuthSession({
    _id: new mongoose.Types.ObjectId(),
    userId: user._id,
    tokenHash: createHash('sha256').update(oldToken).digest('hex'),
    expiresAt: new Date(Date.now() - 60_000),
  })
  AuthSession.findOne = () => ({ select: async () => expiredSession })
  AuthSession.findOneAndUpdate = async (_filter, update) => {
    expiredSession.revokedAt = update.$set.revokedAt
    return expiredSession
  }
  const expiredResponse = await postJson(baseUrl, '/api/auth/refresh', {}, {
    Cookie: `procrm_refresh=${oldToken}`,
  })
  assert.equal(expiredResponse.status, 401)
  assert.ok(expiredSession.revokedAt)
})

test('logout revokes only the session matching the refresh-token hash and clears the cookie', async (context) => {
  const token = 'l'.repeat(43)
  let capturedFilter
  let capturedUpdate
  const original = AuthSession.findOneAndUpdate
  AuthSession.findOneAndUpdate = async (filter, update) => {
    capturedFilter = filter
    capturedUpdate = update
    return { _id: new mongoose.Types.ObjectId() }
  }
  context.after(() => { AuthSession.findOneAndUpdate = original })

  const baseUrl = await startTestServer(context)
  const response = await postJson(baseUrl, '/api/auth/logout', {}, {
    Cookie: `procrm_refresh=${token}`,
  })

  assert.equal(response.status, 204)
  assert.equal(capturedFilter.tokenHash, createHash('sha256').update(token).digest('hex'))
  assert.equal(capturedFilter.tokenHash.includes(token), false)
  assert.ok(capturedUpdate.$set.revokedAt instanceof Date)
  assert.match(response.headers.get('set-cookie'), /Expires=Thu, 01 Jan 1970/i)
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i)
})

test('registration rate limiter returns a safe 429 response after its configured limit', async (context) => {
  registerRateLimiter.resetKey('127.0.0.1')
  const configuredLimit = Number(process.env.AUTH_RATE_LIMIT_MAX || 10)
  const limit = Number.isInteger(configuredLimit) && configuredLimit >= 1 ? configuredLimit : 10
  const baseUrl = await startTestServer(context)
  let lastResponse

  for (let attempt = 0; attempt <= limit; attempt += 1) {
    lastResponse = await postJson(baseUrl, '/api/auth/register', {})
    if (attempt < limit) assert.equal(lastResponse.status, 400)
  }

  assert.equal(lastResponse.status, 429)
  assert.deepEqual(await lastResponse.json(), {
    status: 'error',
    message: 'Too many authentication attempts. Please try again later.',
  })
  registerRateLimiter.resetKey('127.0.0.1')
})
