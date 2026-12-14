import assert from 'node:assert/strict'
import { once } from 'node:events'
import express from 'express'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import test from 'node:test'
import AuthSession from '../models/AuthSession.js'
import Company from '../models/Company.js'
import CompanyMembership from '../models/CompanyMembership.js'
import User from '../models/User.js'
import authenticate from '../middleware/authenticate.js'
import authorizeRoles from '../middleware/authorizeRoles.js'
import requireCompanyContext from '../middleware/requireCompanyContext.js'

const testSecret = 'middleware-test-secret-not-used-outside-this-test-000001'
const userId = new mongoose.Types.ObjectId()
const sessionId = new mongoose.Types.ObjectId()
const companyAId = new mongoose.Types.ObjectId()
const companyBId = new mongoose.Types.ObjectId()
const membershipId = new mongoose.Types.ObjectId()

test.before(() => {
  process.env.JWT_ACCESS_SECRET = testSecret
})

function createUser(overrides = {}) {
  return {
    _id: userId,
    name: 'Test User',
    email: 'user@example.test',
    status: 'active',
    ...overrides,
  }
}

function createSession(overrides = {}) {
  return {
    _id: sessionId,
    userId,
    revokedAt: null,
    expiresAt: new Date(Date.now() + 60_000),
    ...overrides,
  }
}

function createCompany(id, overrides = {}) {
  return {
    _id: id,
    name: id.toString() === companyAId.toString() ? 'Company A' : 'Company B',
    slug: id.toString() === companyAId.toString() ? 'company-a' : 'company-b',
    status: 'active',
    ...overrides,
  }
}

function createMembership(companyId, role = 'employee', overrides = {}) {
  return {
    _id: membershipId,
    userId,
    companyId,
    role,
    status: 'active',
    ...overrides,
  }
}

function createToken(overrides = {}) {
  return jwt.sign(
    { sub: userId.toString(), sid: sessionId.toString(), ...overrides.claims },
    testSecret,
    {
      algorithm: 'HS256',
      audience: 'procrm-client',
      issuer: 'procrm-api',
      expiresIn: overrides.expiresIn ?? 300,
    },
  )
}

function createTestApp() {
  const app = express()
  app.use(express.json())
  app.get('/protected', authenticate, (request, response) => {
    response.json({ auth: request.auth, user: request.user })
  })
  app.post('/tenant', authenticate, requireCompanyContext, (request, response) => {
    response.json({ tenant: request.tenant })
  })
  app.get('/manager', authenticate, requireCompanyContext, authorizeRoles('admin', 'manager'), (_request, response) => {
    response.status(204).end()
  })
  app.get('/admin', authenticate, requireCompanyContext, authorizeRoles('admin'), (_request, response) => {
    response.status(204).end()
  })
  return app
}

async function startTestServer(context) {
  const server = createTestApp().listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve())
  }))
  await once(server, 'listening')
  return `http://127.0.0.1:${server.address().port}`
}

function stubUserFindById(context, lookup) {
  const original = User.findById
  User.findById = lookup
  context.after(() => { User.findById = original })
}

function stubSessionFindOne(context, lookup) {
  const original = AuthSession.findOne
  AuthSession.findOne = lookup
  context.after(() => { AuthSession.findOne = original })
}

function stubMembershipFindOne(context, lookup) {
  const original = CompanyMembership.findOne
  CompanyMembership.findOne = lookup
  context.after(() => { CompanyMembership.findOne = original })
}

function stubCompanyFindOne(context, lookup) {
  const original = Company.findOne
  Company.findOne = lookup
  context.after(() => { Company.findOne = original })
}

function authorization(token = createToken()) {
  return { Authorization: `Bearer ${token}` }
}

test('JWT middleware safely rejects missing, invalid, and expired access tokens', async (context) => {
  let databaseCalls = 0
  stubUserFindById(context, async () => { databaseCalls += 1; return createUser() })
  stubSessionFindOne(context, async () => { databaseCalls += 1; return createSession() })

  const baseUrl = await startTestServer(context)
  const missing = await fetch(`${baseUrl}/protected`)
  const invalid = await fetch(`${baseUrl}/protected`, { headers: authorization('not-a-jwt') })
  const expired = await fetch(`${baseUrl}/protected`, { headers: authorization(createToken({ expiresIn: -1 })) })

  assert.equal(missing.status, 401)
  assert.equal(invalid.status, 401)
  assert.equal(expired.status, 401)
  assert.equal((await expired.json()).message, 'Access token has expired.')
  assert.equal(databaseCalls, 0)
})

test('JWT middleware loads only an active user and unrevoked, unexpired token session', async (context) => {
  const activeUser = createUser()
  const activeSession = createSession()
  let sessionFilter
  stubUserFindById(context, async (id) => {
    assert.equal(id, userId.toString())
    return activeUser
  })
  stubSessionFindOne(context, async (filter) => {
    sessionFilter = filter
    return activeSession
  })

  const baseUrl = await startTestServer(context)
  const response = await fetch(`${baseUrl}/protected`, { headers: authorization() })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(body.auth, { userId: userId.toString(), sessionId: sessionId.toString() })
  assert.deepEqual(body.user, {
    id: userId.toString(),
    name: activeUser.name,
    email: activeUser.email,
    status: 'active',
  })
  assert.equal(sessionFilter._id.toString(), sessionId.toString())
  assert.equal(sessionFilter.userId.toString(), userId.toString())
  assert.equal(sessionFilter.revokedAt, null)
  assert.ok(sessionFilter.expiresAt.$gt instanceof Date)
})

test('JWT middleware rejects disabled users and revoked or expired sessions', async (context) => {
  const baseUrl = await startTestServer(context)
  const activeSession = createSession()
  stubUserFindById(context, async () => createUser())
  let storedSessionState = 'revoked'
  stubSessionFindOne(context, async (filter) => {
    assert.equal(filter._id, sessionId.toString())
    return storedSessionState === 'active' ? activeSession : null
  })

  const revokedSession = await fetch(`${baseUrl}/protected`, { headers: authorization() })
  assert.equal(revokedSession.status, 401)
  assert.equal((await revokedSession.json()).message, 'Session has expired or been revoked.')

  storedSessionState = 'expired'
  const expiredSession = await fetch(`${baseUrl}/protected`, { headers: authorization() })
  assert.equal(expiredSession.status, 401)
  assert.equal((await expiredSession.json()).message, 'Session has expired or been revoked.')

  stubUserFindById(context, async () => createUser({ status: 'disabled' }))
  const disabled = await fetch(`${baseUrl}/protected`, { headers: authorization() })
  assert.equal(disabled.status, 401)
  assert.equal((await disabled.json()).message, 'Account is unavailable.')
})

test('tenant context comes only from an active membership for X-Company-Id', async (context) => {
  stubUserFindById(context, async () => createUser())
  stubSessionFindOne(context, async () => createSession())
  let membershipFilter
  stubMembershipFindOne(context, async (filter) => {
    membershipFilter = filter
    return createMembership(companyAId, 'manager')
  })
  stubCompanyFindOne(context, async (filter) => createCompany(filter._id))

  const baseUrl = await startTestServer(context)
  const response = await fetch(`${baseUrl}/tenant?companyId=${companyBId}`, {
    method: 'POST',
    headers: { ...authorization(), 'Content-Type': 'application/json', 'X-Company-Id': companyAId.toString() },
    body: JSON.stringify({ companyId: companyBId.toString() }),
  })
  const body = await response.json()

  assert.equal(response.status, 200)
  assert.deepEqual(membershipFilter, {
    userId: userId.toString(),
    companyId: companyAId.toString(),
    status: 'active',
  })
  assert.equal(body.tenant.companyId, companyAId.toString())
  assert.equal(body.tenant.role, 'manager')
  assert.equal(body.tenant.company.name, 'Company A')
})

test('tenant context returns 404 for non-member, inactive membership, or inactive company', async (context) => {
  stubUserFindById(context, async () => createUser())
  stubSessionFindOne(context, async () => createSession())
  let membership = null
  let company = createCompany(companyAId)
  stubMembershipFindOne(context, async () => membership)
  stubCompanyFindOne(context, async () => company)

  const baseUrl = await startTestServer(context)
  const requestTenant = (companyId) => fetch(`${baseUrl}/tenant`, {
    method: 'POST',
    headers: { ...authorization(), 'Content-Type': 'application/json', 'X-Company-Id': companyId.toString() },
    body: '{}',
  })

  const nonMember = await requestTenant(companyBId)
  assert.equal(nonMember.status, 404)
  assert.equal((await nonMember.json()).message, 'Company access was not found.')

  membership = createMembership(companyAId, 'employee', { status: 'suspended' })
  const inactiveMembership = await requestTenant(companyAId)
  assert.equal(inactiveMembership.status, 404)

  membership = createMembership(companyAId)
  company = createCompany(companyAId, { status: 'suspended' })
  const inactiveCompany = await requestTenant(companyAId)
  assert.equal(inactiveCompany.status, 404)
})

test('tenant context rejects missing and malformed company selection headers', async (context) => {
  stubUserFindById(context, async () => createUser())
  stubSessionFindOne(context, async () => createSession())
  const baseUrl = await startTestServer(context)

  const missing = await fetch(`${baseUrl}/tenant`, { method: 'POST', headers: authorization() })
  const malformed = await fetch(`${baseUrl}/tenant`, {
    method: 'POST',
    headers: { ...authorization(), 'X-Company-Id': 'not-an-object-id' },
  })

  assert.equal(missing.status, 400)
  assert.equal(malformed.status, 400)
})

test('role authorization distinguishes Admin, Manager, and Employee permissions', async (context) => {
  stubUserFindById(context, async () => createUser())
  stubSessionFindOne(context, async () => createSession())
  let selectedRole = 'employee'
  stubMembershipFindOne(context, async (filter) => createMembership(filter.companyId, selectedRole))
  stubCompanyFindOne(context, async (filter) => createCompany(filter._id))

  const baseUrl = await startTestServer(context)
  const roleRequest = (path) => fetch(`${baseUrl}${path}`, {
    headers: { ...authorization(), 'X-Company-Id': companyAId.toString() },
  })

  const employeeManagerRoute = await roleRequest('/manager')
  const employeeAdminRoute = await roleRequest('/admin')
  assert.equal(employeeManagerRoute.status, 403)
  assert.equal(employeeAdminRoute.status, 403)

  selectedRole = 'manager'
  const managerRoute = await roleRequest('/manager')
  const managerAdminRoute = await roleRequest('/admin')
  assert.equal(managerRoute.status, 204)
  assert.equal(managerAdminRoute.status, 403)

  selectedRole = 'admin'
  const adminManagerRoute = await roleRequest('/manager')
  const adminRoute = await roleRequest('/admin')
  assert.equal(adminManagerRoute.status, 204)
  assert.equal(adminRoute.status, 204)
})
