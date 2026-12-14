import assert from 'node:assert/strict'
import { once } from 'node:events'
import mongoose from 'mongoose'
import test from 'node:test'
import app from '../app.js'
import { connectDatabase } from '../config/database.js'
import Contact from '../models/Contact.js'
import Customer from '../models/Customer.js'
import Lead from '../models/Lead.js'
import Task from '../models/Task.js'

const companyId = new mongoose.Types.ObjectId()

async function listen(context) {
  const server = app.listen(0, '127.0.0.1')
  context.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())))
  await once(server, 'listening')
  return `http://127.0.0.1:${server.address().port}`
}

test('GET /api/health remains public and reports database status', async (context) => {
  const baseUrl = await listen(context)
  const response = await fetch(`${baseUrl}/api/health`)
  const body = await response.json()
  assert.equal(response.status, 200)
  assert.equal(body.status, 'ok')
  assert.equal(body.database.status, 'disconnected')
})

test('unknown API routes return JSON 404', async (context) => {
  const baseUrl = await listen(context)
  const response = await fetch(`${baseUrl}/api/not-a-route`)
  assert.equal(response.status, 404)
  assert.equal((await response.json()).status, 'error')
})

test('CRM models require Company ownership and include scoped indexes', async () => {
  const cases = [
    [Lead, { name: 'A', email: 'a@example.com', phone: '1', company: 'Acme', source: 'Website', status: 'New', assignedTo: 'Alex Morgan', createdDate: 'Today' }],
    [Customer, { name: 'A', email: 'a@example.com', phone: '1', company: 'Acme', address: 'Somewhere', customerType: 'Business', status: 'Active', createdDate: 'Today' }],
    [Contact, { name: 'A', customerId: new mongoose.Types.ObjectId() }],
    [Task, { title: 'Follow up' }],
  ]
  for (const [Model, fields] of cases) {
    await assert.rejects(new Model(fields).validate(), (error) => Boolean(error.errors.companyId))
    const record = new Model({ ...fields, companyId })
    await record.validate()
    assert.equal(record.companyId.toString(), companyId.toString())
    assert.equal(record.deletedAt, null)
    assert.ok(Model.schema.options.timestamps)
    assert.ok(Model.schema.indexes().some(([index]) => index.companyId === 1))
  }
  assert.deepEqual(Task.schema.path('assignee').enumValues, Lead.schema.path('assignedTo').enumValues)
})

test('CRM models preserve validation and relationship constraints', async () => {
  await assert.rejects(new Lead({ companyId, name: 'A' }).validate(), (error) => Boolean(error.errors.email))
  await assert.rejects(new Customer({ companyId, name: 'A' }).validate(), (error) => Boolean(error.errors.email))
  await assert.rejects(new Contact({ companyId, customerId: new mongoose.Types.ObjectId(), email: 'bad' }).validate(), (error) => Boolean(error.errors.email))
  await assert.rejects(new Task({ companyId, title: 'Both', customerId: new mongoose.Types.ObjectId(), leadId: new mongoose.Types.ObjectId() }).validate(), (error) => Boolean(error.errors.leadId))
  const task = new Task({ companyId, title: 'Review', assignee: 'Jordan Lee' })
  await task.validate()
  assert.equal(task.assignee, 'Jordan Lee')
})

test('MongoDB connection fails explicitly when MONGODB_URI is missing without connecting', async () => {
  const originalUri = process.env.MONGODB_URI
  delete process.env.MONGODB_URI
  try { await assert.rejects(connectDatabase(), /MONGODB_URI is not configured/) }
  finally { if (originalUri === undefined) delete process.env.MONGODB_URI; else process.env.MONGODB_URI = originalUri }
})
