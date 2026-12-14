import { Router } from 'express'
import mongoose from 'mongoose'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { requireCompanyContext } from '../middleware/requireCompanyContext.js'
import Customer from '../models/Customer.js'
import Lead from '../models/Lead.js'
import Task from '../models/Task.js'
import { lockActiveParent, permanentlyDeleteRecord, restoreRecord, softDeleteRecord, withMongoTransaction } from '../services/crmRecords.service.js'
import { editable, normalizeRecord, sendNotFound, sendValidationError } from '../services/crmRouteHelpers.js'

const router = Router()
const companyId = (req) => req.tenant.companyId
const fields = ['title', 'description', 'priority', 'status', 'dueDate', 'assignee', 'customerId', 'leadId']
const empty = (value) => value === undefined || value === null || value === ''
router.use('/tasks', authenticate, requireCompanyContext)
router.get('/tasks/deleted', authorizeRoles('admin', 'manager'), async (req, res) => { try { const rows = await Task.find({ companyId: companyId(req), deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).lean(); res.json(rows.map(normalizeRecord)) } catch { res.status(500).json({ status: 'error', message: 'Unable to retrieve tasks from the database.' }) } })
router.get('/tasks', async (req, res) => { try { const rows = await Task.find({ companyId: companyId(req), deletedAt: null }).sort({ createdAt: -1 }).lean(); res.json(rows.map(normalizeRecord)) } catch { res.status(500).json({ status: 'error', message: 'Unable to retrieve tasks from the database.' }) } })
async function verifyReferences(record, req, res, session) {
  for (const field of ['customerId', 'leadId']) {
    if (!record[field]) continue
    const Model = field === 'customerId' ? Customer : Lead
    const label = field === 'customerId' ? 'Customer' : 'Lead'
    if (!await lockActiveParent(Model, record[field], companyId(req), session)) { res.status(404).json({ status: 'error', message: `${label} not found.`, errors: { [field]: `The referenced ${label.toLowerCase()} does not exist.` } }); return false }
  }
  return true
}
router.post('/tasks', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  const record = new Task({ ...editable(req.body ?? {}, fields), companyId: companyId(req) })
  try {
    await record.validate()
    if (!record.customerId && !record.leadId) {
      await record.save()
    } else {
      const linked = await withMongoTransaction(async (session) => {
        if (!await verifyReferences(record, req, res, session)) return false
        await record.save({ session })
        return true
      })
      if (!linked) return
    }
    res.status(201).json(normalizeRecord(record))
  } catch (error) { if (error.name === 'ValidationError') return sendValidationError(res, error, 'Task'); res.status(500).json({ status: 'error', message: 'Unable to create task at this time.' }) }
})
router.put('/tasks/:id', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid task ID.' })
  try {
    const record = await withMongoTransaction(async (session) => {
      const current = await Task.findOne({ _id: req.params.id, companyId: companyId(req), deletedAt: null }).session(session)
      if (!current) return null
      const body = req.body ?? {}
      const updates = editable(body, fields)
      if (Object.hasOwn(body, 'customerId')) { updates.customerId = empty(body.customerId) ? null : body.customerId; if (!Object.hasOwn(body, 'leadId') && updates.customerId) updates.leadId = null }
      if (Object.hasOwn(body, 'leadId')) { updates.leadId = empty(body.leadId) ? null : body.leadId; if (!Object.hasOwn(body, 'customerId') && updates.leadId) updates.customerId = null }
      for (const field of ['customerId', 'leadId']) if (!empty(updates[field]) && !mongoose.isObjectIdOrHexString(updates[field])) { const error = new mongoose.Error.ValidationError(current); error.addError(field, new mongoose.Error.ValidatorError({ path: field, message: `A valid ${field === 'customerId' ? 'customer' : 'lead'} ID is required.` })); throw error }
      current.set(updates)
      await current.validate()
      if (!await verifyReferences(current, req, res, session)) return undefined
      await current.save({ session })
      return current
    })
    if (record === null) return sendNotFound(res, 'Task')
    if (record === undefined) return
    res.json(normalizeRecord(record))
  } catch (error) { if (error.name === 'ValidationError') return sendValidationError(res, error, 'Task'); res.status(500).json({ status: 'error', message: 'Unable to update task at this time.' }) }
})
router.delete('/tasks/:id/permanent', authorizeRoles('admin'), (req, res) => permanent(req, res))
router.post('/tasks/:id/restore', authorizeRoles('admin', 'manager'), (req, res) => restore(req, res))
router.delete('/tasks/:id', authorizeRoles('admin', 'manager'), (req, res) => softDelete(req, res))
async function softDelete(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid task ID.' }); try { const result = await softDeleteRecord({ kind: 'tasks', id: req.params.id, companyId: companyId(req), userId: req.auth.userId }); if (!result) return sendNotFound(res, 'Task'); res.json({ status: 'success', message: 'Task deleted successfully.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to delete task at this time.' }) } }
async function restore(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid task ID.' }); try { const result = await restoreRecord({ kind: 'tasks', id: req.params.id, companyId: companyId(req) }); if (!result) return sendNotFound(res, 'Task'); res.json(normalizeRecord(result)) } catch { res.status(500).json({ status: 'error', message: 'Unable to restore task at this time.' }) } }
async function permanent(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid task ID.' }); try { const result = await permanentlyDeleteRecord({ kind: 'tasks', id: req.params.id, companyId: companyId(req) }); if (!result) return sendNotFound(res, 'Task'); res.json({ status: 'success', message: 'Task permanently deleted.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to permanently delete task at this time.' }) } }
export default router
