import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import Contact from '../models/Contact.js'
import Customer from '../models/Customer.js'
import Lead from '../models/Lead.js'
import Task from '../models/Task.js'

const models = { contacts: Contact, customers: Customer, leads: Lead, tasks: Task }

export async function withMongoTransaction(work) {
  const session = await mongoose.startSession()
  try {
    session.startTransaction()
    const result = await work(session)
    await session.commitTransaction()
    return result
  } catch (error) {
    if (session.inTransaction()) {
      try { await session.abortTransaction() }
      catch { throw new Error('The MongoDB transaction could not be safely aborted.') }
    }
    throw error
  } finally {
    await session.endSession()
  }
}

export async function lockActiveParent(Model, id, companyId, session) {
  const result = await Model.updateOne(
    { _id: id, companyId, deletedAt: null },
    { $inc: { __v: 1 } },
    { session },
  )
  return result.matchedCount === 1
}

function childModelsFor(kind) {
  if (kind === 'customers') return [[Contact, { customerId: null }], [Task, { customerId: null }]]
  if (kind === 'leads') return [[Task, { leadId: null }]]
  return []
}

export async function softDeleteRecord({ kind, id, companyId, userId }) {
  const Model = models[kind]
  if (!Model) throw new TypeError('Unsupported CRM resource.')
  return withMongoTransaction(async (session) => {
    const record = await Model.findOne({ _id: id, companyId, deletedAt: null }).session(session)
    if (!record) return null
    const batchId = randomUUID()
    const deletedAt = new Date()
    const write = { deletedAt, deletedBy: userId, deletionBatchId: batchId }
    record.set(write)
    await record.save({ session })
    for (const [Child, relation] of childModelsFor(kind)) {
      const field = Object.keys(relation)[0]
      await Child.updateMany(
        { companyId, [field]: record._id, deletedAt: null },
        { $set: write },
        { session },
      )
    }
    return { record, batchId }
  })
}

export async function restoreRecord({ kind, id, companyId }) {
  const Model = models[kind]
  if (!Model) throw new TypeError('Unsupported CRM resource.')
  return withMongoTransaction(async (session) => {
    const record = await Model.findOne({ _id: id, companyId, deletedAt: { $ne: null } })
      .select('+deletionBatchId')
      .session(session)
    if (!record) return null
    const batchId = record.deletionBatchId
    record.set({ deletedAt: null, deletedBy: null, deletionBatchId: null })
    await record.save({ session })
    for (const [Child, relation] of childModelsFor(kind)) {
      const field = Object.keys(relation)[0]
      await Child.updateMany(
        { companyId, [field]: record._id, deletionBatchId: batchId, deletedAt: { $ne: null } },
        { $set: { deletedAt: null, deletedBy: null, deletionBatchId: null } },
        { session },
      )
    }
    return record
  })
}

export async function permanentlyDeleteRecord({ kind, id, companyId }) {
  const Model = models[kind]
  if (!Model) throw new TypeError('Unsupported CRM resource.')
  return withMongoTransaction(async (session) => {
    const record = await Model.findOne({ _id: id, companyId, deletedAt: { $ne: null } }).session(session)
    if (!record) return null
    for (const [Child, relation] of childModelsFor(kind)) {
      const field = Object.keys(relation)[0]
      await Child.deleteMany({ companyId, [field]: record._id }, { session })
    }
    await Model.deleteOne({ _id: id, companyId, deletedAt: { $ne: null } }, { session })
    return record
  })
}
