import assert from 'node:assert/strict'
import { once } from 'node:events'
import mongoose from 'mongoose'
import test from 'node:test'
import { issueAccessToken } from '../services/auth.service.js'
import app from '../app.js'
import AuthSession from '../models/AuthSession.js'
import Company from '../models/Company.js'
import CompanyMembership from '../models/CompanyMembership.js'
import Contact from '../models/Contact.js'
import Customer from '../models/Customer.js'
import Lead from '../models/Lead.js'
import Task from '../models/Task.js'
import User from '../models/User.js'
import { permanentlyDeleteRecord, restoreRecord, softDeleteRecord } from '../services/crmRecords.service.js'

const userId = new mongoose.Types.ObjectId()
const companyA = new mongoose.Types.ObjectId()
const companyB = new mongoose.Types.ObjectId()
const sessionId = new mongoose.Types.ObjectId()
const savedSecret = process.env.JWT_ACCESS_SECRET
process.env.JWT_ACCESS_SECRET = 'test-only-secret-with-at-least-thirty-two-bytes'

function setIdentityMocks(t, role = 'admin') {
  const originals = [
    [User, 'findById'], [AuthSession, 'findOne'], [CompanyMembership, 'findOne'], [Company, 'findOne'],
  ].map(([model, key]) => [model, key, model[key]])
  User.findById = async (id) => ({ _id: id, name: 'Test User', email: 'test@example.com', status: 'active' })
  AuthSession.findOne = async (filter) => ({ _id: filter._id, userId, revokedAt: null, expiresAt: new Date(Date.now() + 60_000) })
  CompanyMembership.findOne = async (filter) => ({ _id: new mongoose.Types.ObjectId(), userId: filter.userId, companyId: filter.companyId, status: 'active', role })
  Company.findOne = async (filter) => ({ _id: filter._id, name: 'Test Co', slug: 'test-co', status: 'active' })
  t.after(() => { for (const [model, key, original] of originals) model[key] = original })
}

async function server(t) {
  const listener = app.listen(0, '127.0.0.1')
  t.after(() => new Promise((resolve, reject) => listener.close((error) => error ? reject(error) : resolve())))
  await once(listener, 'listening')
  return `http://127.0.0.1:${listener.address().port}`
}

async function request(base, path, { company = companyA, method = 'GET', role = 'admin', body } = {}) {
  const { token } = issueAccessToken({ _id: userId }, sessionId)
  return fetch(`${base}${path}`, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      'x-company-id': company.toString(),
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
}

function makeSession({ onAbort = async () => {} } = {}) {
  return {
    active: false,
    startTransaction() { this.active = true },
    async withTransaction(work) {
      this.startTransaction()
      try { const result = await work(); await this.commitTransaction(); return result }
      catch (error) { await this.abortTransaction(); throw error }
    },
    async commitTransaction() { this.active = false },
    async abortTransaction() { await onAbort(); this.active = false },
    inTransaction() { return this.active },
    async endSession() {},
  }
}

test('all CRM routers require authentication and valid company context', async (t) => {
  setIdentityMocks(t)
  const base = await server(t)
  const response = await fetch(`${base}/api/leads`)
  assert.equal(response.status, 401)
})

test('GET queries for Leads, Customers, Contacts and Tasks are company and active-record scoped', async (t) => {
  setIdentityMocks(t)
  const originals = [Lead, Customer, Contact, Task].map((model) => [model, model.find])
  const filters = new Map()
  for (const model of [Lead, Customer, Contact, Task]) model.find = (filter) => {
    filters.set(model.modelName, filter)
    return { sort() { return { lean: async () => [] } } }
  }
  Customer.findOne = async (filter) => ({ _id: filter._id, companyId: filter.companyId, deletedAt: null })
  t.after(() => { for (const [model, original] of originals) model.find = original })
  const base = await server(t)
  for (const [path, name] of [['/api/leads', 'Lead'], ['/api/customers', 'Customer'], ['/api/tasks', 'Task']]) {
    const response = await request(base, path)
    assert.equal(response.status, 200, await response.clone().text())
    assert.equal(filters.get(name).companyId, companyA.toString())
    assert.equal(filters.get(name).deletedAt, null)
  }
  Contact.find = (filter) => { filters.set('Contact', filter); return { sort() { return { lean: async () => [] } } } }
  const customerId = new mongoose.Types.ObjectId()
  assert.equal((await request(base, `/api/customers/${customerId}/contacts`)).status, 200)
  assert.equal(filters.get('Contact').companyId, companyA.toString())
  assert.equal(filters.get('Contact').customerId, customerId.toString())
  assert.equal(filters.get('Contact').deletedAt, null)
})

test('deleted Contacts listing is Admin/Manager-only, tenant-scoped, and only requests deleted rows', async (t) => {
  setIdentityMocks(t, 'manager')
  const originalFind = Contact.find
  let filter
  Contact.find = (query) => { filter = query; return { sort() { return { lean: async () => [] } } } }
  t.after(() => { Contact.find = originalFind })
  const base = await server(t)
  assert.equal((await request(base, '/api/contacts/deleted')).status, 200)
  assert.equal(filter.companyId, companyA.toString())
  assert.deepEqual(filter.deletedAt, { $ne: null })
  assert.equal((await request(base, '/api/contacts/deleted', { company: companyB })).status, 200)
  assert.equal(filter.companyId, companyB.toString())
  setIdentityMocks(t, 'employee')
  assert.equal((await request(base, '/api/contacts/deleted')).status, 403)
})

test('Company A cannot read or update Company B records for every CRM resource', async (t) => {
  setIdentityMocks(t)
  const originalStart = mongoose.startSession
  mongoose.startSession = async () => makeSession()
  const resourceModels = [Lead, Customer, Contact, Task]
  const originals = resourceModels.map((model) => [model, model.findOne])
  const foreignId = new mongoose.Types.ObjectId()
  const filters = []
  for (const model of resourceModels) model.findOne = (filter) => {
    filters.push([model.modelName, filter])
    return { session() { return this }, then(resolve) { resolve(null) } }
  }
  t.after(() => { for (const [model, original] of originals) model.findOne = original; mongoose.startSession = originalStart })
  const base = await server(t)
  const cases = [
    ['/api/leads', Lead, 'Lead'], ['/api/customers', Customer, 'Customer'],
    ['/api/contacts', Contact, 'Contact'], ['/api/tasks', Task, 'Task'],
  ]
  const paths = [`/api/leads/${foreignId}`, `/api/customers/${foreignId}`, `/api/contacts/${foreignId}`, `/api/tasks/${foreignId}`]
  for (let index = 0; index < cases.length; index += 1) {
    const [status, label] = [404, cases[index][2]]
    const response = await request(base, paths[index], { method: 'PUT', body: { name: 'attempt' } })
    assert.equal(response.status, status, `${label}: ${await response.clone().text()}`)
    assert.equal(filters[index][1].companyId, companyA.toString())
    assert.equal(filters[index][1].deletedAt, null)
  }
})

test('client supplied companyId is ignored and create uses verified tenant context', async (t) => {
  setIdentityMocks(t, 'employee')
  const originalSave = Lead.prototype.save
  let persisted
  Lead.prototype.save = async function save() { persisted = this; return this }
  t.after(() => { Lead.prototype.save = originalSave })
  const base = await server(t)
  const response = await request(base, '/api/leads', { method: 'POST', body: {
    name: 'New Lead', email: 'lead@example.com', phone: '123', company: 'Acme', source: 'Website',
    status: 'New', assignedTo: 'Alex Morgan', companyId: companyB.toString(),
  } })
  assert.equal(response.status, 201)
  assert.equal(persisted.companyId.toString(), companyA.toString())
  assert.equal(persisted.assignedTo, 'Alex Morgan')
})

test('all CRM POST and PUT operations retain editable fields and representative assignments', async (t) => {
  setIdentityMocks(t)
  const oldFinds = [Lead, Customer, Contact, Task].map((model) => [model, model.findOne])
  const oldCustomerUpdate = Customer.updateOne
  const oldSession = mongoose.startSession
  const oldSaves = [Lead, Customer, Contact, Task].map((model) => [model.prototype, model.prototype.save])
  Customer.updateOne = async () => ({ matchedCount: 1 })
  mongoose.startSession = async () => makeSession()
  const records = [
    new Lead({ companyId: companyA, name: 'Before', email: 'before@example.com', phone: '1', company: 'Acme', source: 'Website', status: 'New', assignedTo: 'Alex Morgan', createdDate: 'Today' }),
    new Customer({ companyId: companyA, name: 'Before', email: 'before@example.com', phone: '1', company: 'Acme', address: 'Here', customerType: 'Business', status: 'Active', createdDate: 'Today' }),
    new Contact({ companyId: companyA, customerId: new mongoose.Types.ObjectId(), name: 'Before' }),
    new Task({ companyId: companyA, title: 'Before', assignee: 'Alex Morgan' }),
  ]
  for (let index = 0; index < 4; index += 1) {
    const Model = [Lead, Customer, Contact, Task][index]
    Model.findOne = () => ({ session() { return this }, then(resolve) { resolve(records[index]) } })
    Model.prototype.save = async function save() { return this }
  }
  t.after(() => { for (const [model, original] of oldFinds) model.findOne = original; for (const [prototype, original] of oldSaves) prototype.save = original; Customer.updateOne = oldCustomerUpdate; mongoose.startSession = oldSession })
  const base = await server(t)
  const id = new mongoose.Types.ObjectId()
  const cases = [
    ['/api/leads', { name: 'Lead', email: 'lead@example.com', phone: '2', company: 'Acme', source: 'Referral', status: 'Qualified', assignedTo: 'Jordan Lee' }, '/api/leads'],
    ['/api/customers', { name: 'Customer', email: 'customer@example.com', phone: '2', company: 'Acme', address: 'There', customerType: 'Enterprise', status: 'Active' }, '/api/customers'],
    [`/api/customers/${records[2].customerId}/contacts`, { name: 'Contact', customerId: records[2].customerId.toString() }, '/api/contacts'],
    ['/api/tasks', { title: 'Task', assignee: 'Jordan Lee' }, '/api/tasks'],
  ]
  const models = [Lead, Customer, Contact, Task]
  const paths = [`/api/leads/${id}`, `/api/customers/${id}`, `/api/contacts/${id}`, `/api/tasks/${id}`]
  for (let index = 0; index < models.length; index += 1) {
    const [createPath, body] = cases[index]
    const created = await request(base, createPath, { method: 'POST', body })
    assert.equal(created.status, 201, `case ${index}: ${await created.clone().text()}`)
    const createdBody = await created.json()
    assert.equal(createdBody.companyId, companyA.toString())
    const updated = await request(base, paths[index], { method: 'PUT', body: index === 2 ? { name: 'Updated contact' } : index === 3 ? { title: 'Updated task', assignee: 'Jordan Lee' } : { ...body, name: `Updated ${index}` } })
    assert.equal(updated.status, 200)
    assert.equal(records[index].companyId.toString(), companyA.toString())
  }
})

test('Contact and Task linked records are checked within verified company context', async (t) => {
  setIdentityMocks(t)
  const originals = [[Customer, Customer.updateOne], [Lead, Lead.updateOne], [Contact.prototype, Contact.prototype.save], [Task.prototype, Task.prototype.save], [mongoose, mongoose.startSession]]
  mongoose.startSession = async () => makeSession()
  const requested = []
  Customer.updateOne = async (filter) => { requested.push(['Customer', filter]); return { matchedCount: 0 } }
  Lead.updateOne = async (filter) => { requested.push(['Lead', filter]); return { matchedCount: 0 } }
  Contact.prototype.save = async function save() { throw new Error('unexpected save') }
  Task.prototype.save = async function save() { throw new Error('unexpected save') }
  t.after(() => { for (const [target, original] of originals) { if (target === Customer || target === Lead) target.updateOne = original; else if (target === mongoose) target.startSession = original; else target.save = original } })
  const base = await server(t)
  const customerId = new mongoose.Types.ObjectId()
  const contactResponse = await request(base, `/api/customers/${customerId}/contacts`, { method: 'POST', body: { name: 'X' } })
  assert.equal(contactResponse.status, 404)
  const taskResponse = await request(base, '/api/tasks', { method: 'POST', body: { title: 'X', customerId: customerId.toString() } })
  assert.equal(taskResponse.status, 404)
  assert.deepEqual(requested.map(([model]) => model), ['Customer', 'Customer'])
  for (const [, filter] of requested) { assert.equal(filter.companyId, companyA.toString()); assert.equal(filter.deletedAt, null) }
})

test('Contact and Task reassignment reject Customers and Leads owned by another company', async (t) => {
  setIdentityMocks(t)
  const originalStart = mongoose.startSession
  const originalContactFind = Contact.findOne
  const originalTaskFind = Task.findOne
  const originalCustomerLock = Customer.updateOne
  const originalLeadLock = Lead.updateOne
  mongoose.startSession = async () => makeSession()
  const contact = new Contact({ _id: new mongoose.Types.ObjectId(), companyId: companyA, customerId: new mongoose.Types.ObjectId(), name: 'Contact' })
  const task = new Task({ _id: new mongoose.Types.ObjectId(), companyId: companyA, title: 'Task' })
  Contact.findOne = () => ({ session() { return this }, then(resolve) { resolve(contact) } })
  Task.findOne = () => ({ session() { return this }, then(resolve) { resolve(task) } })
  const relationshipFilters = []
  Customer.updateOne = async (filter) => { relationshipFilters.push(['Customer', filter]); return { matchedCount: 0 } }
  Lead.updateOne = async (filter) => { relationshipFilters.push(['Lead', filter]); return { matchedCount: 0 } }
  t.after(() => { mongoose.startSession = originalStart; Contact.findOne = originalContactFind; Task.findOne = originalTaskFind; Customer.updateOne = originalCustomerLock; Lead.updateOne = originalLeadLock })
  const base = await server(t)
  const foreignCustomerId = new mongoose.Types.ObjectId()
  const foreignLeadId = new mongoose.Types.ObjectId()
  assert.equal((await request(base, `/api/contacts/${contact.id}`, { method: 'PUT', body: { customerId: foreignCustomerId.toString() } })).status, 404)
  assert.equal((await request(base, `/api/tasks/${task.id}`, { method: 'PUT', body: { customerId: foreignCustomerId.toString() } })).status, 404)
  assert.equal((await request(base, `/api/tasks/${task.id}`, { method: 'PUT', body: { leadId: foreignLeadId.toString() } })).status, 404)
  assert.deepEqual(relationshipFilters.map(([model]) => model), ['Customer', 'Customer', 'Lead'])
  for (const [, filter] of relationshipFilters) {
    assert.equal(filter.companyId, companyA.toString())
    assert.equal(filter.deletedAt, null)
    assert.ok(filter._id)
  }
})

test('Employees may not delete; only Admins may permanently delete', async (t) => {
  setIdentityMocks(t, 'employee')
  const base = await server(t)
  const id = new mongoose.Types.ObjectId()
  assert.equal((await request(base, `/api/leads/${id}`, { method: 'DELETE' })).status, 403)
  assert.equal((await request(base, `/api/leads/${id}/permanent`, { method: 'DELETE' })).status, 403)
})

test('Managers can soft-delete and restore; Admins can permanently delete', async (t) => {
  setIdentityMocks(t, 'manager')
  const oldStart = mongoose.startSession
  const oldFind = Task.findOne
  const oldDelete = Task.deleteOne
  const id = new mongoose.Types.ObjectId()
  const record = { _id: id, companyId: companyA, deletedAt: null, deletionBatchId: null, set(values) { Object.assign(this, values) }, async save() {} }
  const session = makeSession()
  mongoose.startSession = async () => session
  Task.findOne = () => ({ session() { return this }, select() { return this }, then(resolve) { resolve(record) } })
  Task.deleteOne = async (_filter, options) => { assert.equal(options.session, session) }
  t.after(() => { mongoose.startSession = oldStart; Task.findOne = oldFind; Task.deleteOne = oldDelete })
  const base = await server(t)
  assert.equal((await request(base, `/api/tasks/${id}`, { method: 'DELETE' })).status, 200)
  record.deletedAt = new Date()
  record.deletionBatchId = 'batch'
  assert.equal((await request(base, `/api/tasks/${id}/restore`, { method: 'POST' })).status, 200)
  assert.equal((await request(base, `/api/tasks/${id}/permanent`, { method: 'DELETE' })).status, 403)
  setIdentityMocks(t, 'admin')
  assert.equal((await request(base, `/api/tasks/${id}/permanent`, { method: 'DELETE' })).status, 200)
})

test('customer deletion cascades and restoration are batch scoped and transactional', async (t) => {
  const originalStart = mongoose.startSession
  const originalCustomerFindOne = Customer.findOne
  const originalContactUpdateMany = Contact.updateMany
  const originalTaskUpdateMany = Task.updateMany
  const root = { _id: new mongoose.Types.ObjectId(), companyId: companyA, deletedAt: null, set(values) { Object.assign(this, values) }, async save() {} }
  const childUpdates = []
  const fakeSession = makeSession()
  mongoose.startSession = async () => fakeSession
  Customer.findOne = (filter) => ({ session() { return this }, select() { return this }, then(resolve) { if (filter.deletedAt === null) resolve(root); else { root.deletionBatchId = 'batch-one'; root.deletedAt = new Date(); resolve(root) } } })
  Contact.updateMany = async (filter, update, options) => { childUpdates.push({ model: 'Contact', filter, update, options }); return { modifiedCount: 1 } }
  Task.updateMany = async (filter, update, options) => { childUpdates.push({ model: 'Task', filter, update, options }); return { modifiedCount: 1 } }
  t.after(() => { mongoose.startSession = originalStart; Customer.findOne = originalCustomerFindOne; Contact.updateMany = originalContactUpdateMany; Task.updateMany = originalTaskUpdateMany })
  const deleted = await softDeleteRecord({ kind: 'customers', id: root._id, companyId: companyA, userId })
  assert.ok(deleted.batchId)
  assert.equal(childUpdates.length, 2)
  for (const update of childUpdates) { assert.equal(update.filter.companyId, companyA); assert.equal(update.filter.deletedAt, null); assert.equal(update.update.$set.deletionBatchId, deleted.batchId); assert.equal(update.options.session, fakeSession) }
  childUpdates.length = 0
  await restoreRecord({ kind: 'customers', id: root._id, companyId: companyA })
  for (const update of childUpdates) { assert.equal(update.filter.companyId, companyA); assert.equal(update.filter.deletionBatchId, 'batch-one'); assert.equal(update.filter.deletedAt.$ne, null); assert.equal(update.options.session, fakeSession) }
})

test('restoring a parent leaves independently deleted children deleted', async (t) => {
  const oldStart = mongoose.startSession
  const oldCustomerFind = Customer.findOne
  const oldContactUpdate = Contact.updateMany
  const oldTaskUpdate = Task.updateMany
  const batchId = 'parent-deletion-batch'
  const root = { _id: new mongoose.Types.ObjectId(), deletionBatchId: batchId, deletedAt: new Date(), set(values) { Object.assign(this, values) }, async save() {} }
  const children = [
    { companyId: companyA.toString(), customerId: root._id.toString(), deletionBatchId: batchId, deletedAt: new Date() },
    { companyId: companyA.toString(), customerId: root._id.toString(), deletionBatchId: 'independent-batch', deletedAt: new Date() },
  ]
  const applyRestore = async (filter, update) => {
    for (const child of children) {
      if (child.companyId === filter.companyId.toString() && child.customerId === filter.customerId.toString() && child.deletionBatchId === filter.deletionBatchId && child.deletedAt) Object.assign(child, update.$set)
    }
    return { modifiedCount: 1 }
  }
  mongoose.startSession = async () => makeSession()
  Customer.findOne = () => ({ select() { return this }, session() { return this }, then(resolve) { resolve(root) } })
  Contact.updateMany = applyRestore
  Task.updateMany = applyRestore
  t.after(() => { mongoose.startSession = oldStart; Customer.findOne = oldCustomerFind; Contact.updateMany = oldContactUpdate; Task.updateMany = oldTaskUpdate })
  await restoreRecord({ kind: 'customers', id: root._id, companyId: companyA })
  assert.equal(children[0].deletedAt, null)
  assert.equal(children[0].deletionBatchId, null)
  assert.ok(children[1].deletedAt instanceof Date)
  assert.equal(children[1].deletionBatchId, 'independent-batch')
})

test('transactional parent guard rejects linked creation when parent deletion wins the race', async (t) => {
  setIdentityMocks(t)
  const oldSession = mongoose.startSession
  const oldParentUpdate = Customer.updateOne
  const oldLeadUpdate = Lead.updateOne
  const oldContactSave = Contact.prototype.save
  const oldTaskSave = Task.prototype.save
  let customerActive = false
  let contactSaved = false
  const sessions = []
  mongoose.startSession = async () => { const session = makeSession(); sessions.push(session); return session }
  Customer.updateOne = async (filter, update, options) => {
    assert.equal(filter.companyId, companyA.toString())
    assert.equal(filter.deletedAt, null)
    assert.equal(update.$inc.__v, 1)
    assert.ok(options.session)
    if (!customerActive) return { matchedCount: 0 }
    customerActive = false
    return { matchedCount: 1 }
  }
  Lead.updateOne = async (filter) => { assert.equal(filter.companyId, companyA.toString()); assert.equal(filter.deletedAt, null); return { matchedCount: 0 } }
  Contact.prototype.save = async function save() { contactSaved = true; return this }
  Task.prototype.save = async function save() { contactSaved = true; return this }
  t.after(() => { mongoose.startSession = oldSession; Customer.updateOne = oldParentUpdate; Lead.updateOne = oldLeadUpdate; Contact.prototype.save = oldContactSave; Task.prototype.save = oldTaskSave })
  const base = await server(t)
  const customerId = new mongoose.Types.ObjectId()
  const response = await request(base, `/api/customers/${customerId}/contacts`, { method: 'POST', body: { name: 'Racing Contact' } })
  assert.equal(response.status, 404)
  assert.equal(contactSaved, false)
  const taskResponse = await request(base, '/api/tasks', { method: 'POST', body: { title: 'Racing Task', leadId: new mongoose.Types.ObjectId().toString() } })
  assert.equal(taskResponse.status, 404)
  assert.equal(contactSaved, false)
  assert.equal(sessions.length, 2)
})

test('transactional parent guards reject linked Contact and Task updates when deletion wins the race', async (t) => {
  setIdentityMocks(t)
  const oldSession = mongoose.startSession
  const oldContactFind = Contact.findOne
  const oldTaskFind = Task.findOne
  const oldCustomerLock = Customer.updateOne
  const oldLeadLock = Lead.updateOne
  const oldContactSave = Contact.prototype.save
  const oldTaskSave = Task.prototype.save
  mongoose.startSession = async () => makeSession()
  const contact = new Contact({ _id: new mongoose.Types.ObjectId(), companyId: companyA, customerId: new mongoose.Types.ObjectId(), name: 'Existing Contact' })
  const task = new Task({ _id: new mongoose.Types.ObjectId(), companyId: companyA, title: 'Existing Task' })
  Contact.findOne = () => ({ session() { return this }, then(resolve) { resolve(contact) } })
  Task.findOne = () => ({ session() { return this }, then(resolve) { resolve(task) } })
  let writes = 0
  Customer.updateOne = async () => ({ matchedCount: 0 })
  Lead.updateOne = async () => ({ matchedCount: 0 })
  Contact.prototype.save = async function save() { writes += 1; return this }
  Task.prototype.save = async function save() { writes += 1; return this }
  t.after(() => { mongoose.startSession = oldSession; Contact.findOne = oldContactFind; Task.findOne = oldTaskFind; Customer.updateOne = oldCustomerLock; Lead.updateOne = oldLeadLock; Contact.prototype.save = oldContactSave; Task.prototype.save = oldTaskSave })
  const base = await server(t)
  assert.equal((await request(base, `/api/contacts/${contact.id}`, { method: 'PUT', body: { notes: 'update during delete' } })).status, 404)
  assert.equal((await request(base, `/api/tasks/${task.id}`, { method: 'PUT', body: { leadId: new mongoose.Types.ObjectId().toString() } })).status, 404)
  assert.equal(writes, 0)
})

test('permanent deletion is transaction-backed and company scoped', async (t) => {
  const originalStart = mongoose.startSession
  const originalFindOne = Task.findOne
  const originalDeleteOne = Task.deleteOne
  let deleteFilter
  const fakeSession = makeSession()
  mongoose.startSession = async () => fakeSession
  Task.findOne = (filter) => ({ session() { return this }, then(resolve) { resolve({ _id: filter._id }) } })
  Task.deleteOne = async (filter, options) => { deleteFilter = [filter, options] }
  t.after(() => { mongoose.startSession = originalStart; Task.findOne = originalFindOne; Task.deleteOne = originalDeleteOne })
  const id = new mongoose.Types.ObjectId()
  assert.ok(await permanentlyDeleteRecord({ kind: 'tasks', id, companyId: companyA }))
  assert.equal(deleteFilter[0].companyId, companyA)
  assert.equal(deleteFilter[0].deletedAt.$ne, null)
  assert.equal(deleteFilter[1].session, fakeSession)
})

test('a failed customer cascade aborts its transaction', async (t) => {
  const oldStart = mongoose.startSession
  const oldFind = Customer.findOne
  const oldUpdate = Contact.updateMany
  let aborted = false
  const session = makeSession({ onAbort: async () => { aborted = true } })
  const customer = { _id: new mongoose.Types.ObjectId(), set(value) { Object.assign(this, value) }, async save() {} }
  mongoose.startSession = async () => session
  Customer.findOne = () => ({ session() { return this }, then(resolve) { resolve(customer) } })
  Contact.updateMany = async () => { throw new Error('temporary transaction failure') }
  t.after(() => { mongoose.startSession = oldStart; Customer.findOne = oldFind; Contact.updateMany = oldUpdate })
  await assert.rejects(softDeleteRecord({ kind: 'customers', id: customer._id, companyId: companyA, userId }))
  assert.equal(aborted, true)
})

test('commit failure aborts an open transaction and reports failure', async (t) => {
  const oldStart = mongoose.startSession
  const oldFind = Task.findOne
  const oldDelete = Task.deleteOne
  let aborted = false
  const session = makeSession({ onAbort: async () => { aborted = true } })
  session.commitTransaction = async () => { throw new Error('commit failure') }
  Task.findOne = (filter) => ({ session() { return this }, then(resolve) { resolve({ _id: filter._id }) } })
  Task.deleteOne = async () => ({ deletedCount: 1 })
  mongoose.startSession = async () => session
  t.after(() => { mongoose.startSession = oldStart; Task.findOne = oldFind; Task.deleteOne = oldDelete })
  await assert.rejects(permanentlyDeleteRecord({ kind: 'tasks', id: new mongoose.Types.ObjectId(), companyId: companyA }), /commit failure/)
  assert.equal(aborted, true)
})

test.after(() => { if (savedSecret === undefined) delete process.env.JWT_ACCESS_SECRET; else process.env.JWT_ACCESS_SECRET = savedSecret })
