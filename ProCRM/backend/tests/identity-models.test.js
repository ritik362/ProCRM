import assert from 'node:assert/strict'
import mongoose from 'mongoose'
import test from 'node:test'
import AuthSession from '../models/AuthSession.js'
import Company from '../models/Company.js'
import CompanyMembership from '../models/CompanyMembership.js'
import User from '../models/User.js'

const validBcryptHash = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

test('User normalizes email, validates required identity fields, and hides password hashes', async () => {
  const user = new User({
    name: '  Ritik Sharma  ',
    email: '  Ritik@Example.com  ',
    passwordHash: validBcryptHash,
  })

  await user.validate()
  assert.equal(user.name, 'Ritik Sharma')
  assert.equal(user.email, 'ritik@example.com')
  assert.equal(user.status, 'active')
  assert.equal(User.schema.options.timestamps, true)
  assert.equal(User.schema.path('password'), undefined)
  assert.equal(User.schema.path('passwordHash').options.select, false)

  const invalid = new User({ email: 'not-an-email', passwordHash: 'plaintext-password' })
  await assert.rejects(invalid.validate(), (error) => {
    assert.ok(error.errors.name)
    assert.ok(error.errors.email)
    assert.ok(error.errors.passwordHash)
    return true
  })
})

test('User enforces global email uniqueness with a unique index', () => {
  const emailIndexes = User.schema.indexes().filter(([fields]) => fields.email === 1)
  assert.equal(emailIndexes.length, 1)
  assert.equal(emailIndexes[0][1].unique, true)
  assert.equal(User.schema.path('email').options.lowercase, true)
})

test('Company validates names, normalized slugs, status, timestamps, and unique slug index', async () => {
  const company = new Company({ name: '  ProCRM Workspace  ', slug: '  North-Star  ' })
  await company.validate()

  assert.equal(company.name, 'ProCRM Workspace')
  assert.equal(company.slug, 'north-star')
  assert.equal(company.status, 'active')
  assert.equal(Company.schema.options.timestamps, true)

  const invalid = new Company({ name: '   ', slug: 'Invalid Slug!' })
  await assert.rejects(invalid.validate(), (error) => {
    assert.ok(error.errors.name)
    assert.ok(error.errors.slug)
    return true
  })

  const slugIndex = Company.schema.indexes().find(([fields]) => fields.slug === 1)
  assert.ok(slugIndex)
  assert.equal(slugIndex[1].unique, true)
})

test('CompanyMembership validates roles, statuses, references, and unique company/user pairs', async () => {
  const companyId = new mongoose.Types.ObjectId()
  const userId = new mongoose.Types.ObjectId()
  const membership = new CompanyMembership({ companyId, userId, role: 'admin', status: 'active' })
  await membership.validate()

  assert.equal(membership.companyId.toString(), companyId.toString())
  assert.equal(membership.userId.toString(), userId.toString())
  assert.equal(CompanyMembership.schema.path('companyId').options.ref, 'Company')
  assert.equal(CompanyMembership.schema.path('userId').options.ref, 'User')
  assert.equal(CompanyMembership.schema.options.timestamps, true)

  for (const role of ['admin', 'manager', 'employee']) {
    membership.role = role
    await membership.validate()
  }

  membership.role = 'owner'
  await assert.rejects(membership.validate(), (error) => Boolean(error.errors.role))

  const pairIndex = CompanyMembership.schema.indexes().find(([fields]) =>
    fields.companyId === 1 && fields.userId === 1,
  )
  assert.ok(pairIndex)
  assert.equal(pairIndex[1].unique, true)
})

test('AuthSession stores only a validated hash, references User, and indexes session lookup', async () => {
  const userId = new mongoose.Types.ObjectId()
  const session = new AuthSession({
    userId,
    tokenHash: 'a'.repeat(64),
    expiresAt: new Date('2027-01-01T00:00:00.000Z'),
  })
  await session.validate()

  assert.equal(session.userId.toString(), userId.toString())
  assert.equal(AuthSession.schema.path('userId').options.ref, 'User')
  assert.equal(AuthSession.schema.path('tokenHash').options.select, false)
  assert.equal(AuthSession.schema.path('refreshToken'), undefined)
  assert.equal(AuthSession.schema.options.timestamps, true)

  const invalid = new AuthSession({ userId, tokenHash: 'plain-refresh-token', expiresAt: new Date() })
  await assert.rejects(invalid.validate(), (error) => Boolean(error.errors.tokenHash))

  const uniqueHashIndex = AuthSession.schema.indexes().find(([fields]) => fields.tokenHash === 1)
  assert.ok(uniqueHashIndex)
  assert.equal(uniqueHashIndex[1].unique, true)

  const userExpiryIndex = AuthSession.schema.indexes().find(([fields]) =>
    fields.userId === 1 && fields.expiresAt === 1,
  )
  assert.ok(userExpiryIndex)
})
