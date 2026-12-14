import { Router } from 'express'
import mongoose from 'mongoose'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { requireCompanyContext } from '../middleware/requireCompanyContext.js'
import Contact from '../models/Contact.js'
import Customer from '../models/Customer.js'
import { lockActiveParent, permanentlyDeleteRecord, restoreRecord, softDeleteRecord, withMongoTransaction } from '../services/crmRecords.service.js'
import { editable, normalizeRecord, sendNotFound } from '../services/crmRouteHelpers.js'

const router = Router()
const companyId = (req) => req.tenant.companyId
const fields = ['name', 'email', 'phone', 'jobTitle', 'department', 'notes']
router.use('/customers', authenticate, requireCompanyContext)
router.use('/contacts', authenticate, requireCompanyContext)
router.get('/contacts/deleted', authorizeRoles('admin', 'manager'), async (req, res) => {
  try {
    const rows = await Contact.find({ companyId: companyId(req), deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).lean()
    res.json(rows.map(normalizeRecord))
  } catch {
    res.status(500).json({ status: 'error', message: 'Unable to retrieve contacts from the database.' })
  }
})
router.get('/customers/:customerId/contacts', async (req, res) => {
  const { customerId } = req.params
  if (!mongoose.isObjectIdOrHexString(customerId)) return res.status(400).json({ status: 'error', message: 'Invalid customer ID.' })
  try { const customer = await Customer.findOne({ _id: customerId, companyId: companyId(req), deletedAt: null }); if (!customer) return sendNotFound(res, 'Customer'); const rows = await Contact.find({ customerId, companyId: companyId(req), deletedAt: null }).sort({ createdAt: -1 }).lean(); res.json(rows.map(normalizeRecord)) } catch { res.status(500).json({ status: 'error', message: 'Unable to retrieve contacts from the database.' }) }
})
router.post('/customers/:customerId/contacts', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  const { customerId } = req.params
  if (!mongoose.isObjectIdOrHexString(customerId)) return res.status(400).json({ status: 'error', message: 'Invalid customer ID.' })
  const record = new Contact({ ...editable(req.body ?? {}, fields), companyId: companyId(req), customerId })
  try {
    await record.validate()
    const created = await withMongoTransaction(async (session) => {
      if (!await lockActiveParent(Customer, customerId, companyId(req), session)) return false
      await record.save({ session })
      return true
    })
    if (!created) return sendNotFound(res, 'Customer')
    res.status(201).json(normalizeRecord(record))
  } catch (error) { if (error.name === 'ValidationError') return res.status(400).json({ status: 'error', message: 'Contact validation failed.', errors: Object.fromEntries(Object.entries(error.errors).map(([key, value]) => [key, value.message])) }); res.status(500).json({ status: 'error', message: 'Unable to create contact at this time.' }) }
})
router.put('/contacts/:contactId', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  const { contactId } = req.params
  if (!mongoose.isObjectIdOrHexString(contactId)) return res.status(400).json({ status: 'error', message: 'Invalid contact ID.' })
  const body = req.body ?? {}
  const updates = editable(body, fields)
  if (Object.hasOwn(body, 'customerId') && !mongoose.isObjectIdOrHexString(body.customerId)) return res.status(400).json({ status: 'error', message: 'Invalid customer ID.' })
  try {
    let parentMissing = false
    const record = await withMongoTransaction(async (session) => {
      const current = await Contact.findOne({ _id: contactId, companyId: companyId(req), deletedAt: null }).session(session)
      if (!current) return null
      const customerId = Object.hasOwn(body, 'customerId') ? body.customerId : current.customerId
      if (!await lockActiveParent(Customer, customerId, companyId(req), session)) { parentMissing = true; return null }
      if (Object.hasOwn(body, 'customerId')) updates.customerId = customerId
      current.set(updates)
      await current.validate()
      await current.save({ session })
      return current
    })
    if (!record) return sendNotFound(res, parentMissing ? 'Customer' : 'Contact')
    res.json(normalizeRecord(record))
  } catch (error) { if (error.name === 'ValidationError') return res.status(400).json({ status: 'error', message: 'Contact validation failed.', errors: Object.fromEntries(Object.entries(error.errors).map(([key, value]) => [key, value.message])) }); res.status(500).json({ status: 'error', message: 'Unable to update contact at this time.' }) }
})
router.delete('/contacts/:contactId/permanent', authorizeRoles('admin'), (req, res) => permanent(req, res))
router.post('/contacts/:contactId/restore', authorizeRoles('admin', 'manager'), (req, res) => restore(req, res))
router.delete('/contacts/:contactId', authorizeRoles('admin', 'manager'), (req, res) => softDelete(req, res))
async function softDelete(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.contactId)) return res.status(400).json({ status: 'error', message: 'Invalid contact ID.' }); try { const result = await softDeleteRecord({ kind: 'contacts', id: req.params.contactId, companyId: companyId(req), userId: req.auth.userId }); if (!result) return sendNotFound(res, 'Contact'); res.json({ status: 'success', message: 'Contact deleted successfully.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to delete contact at this time.' }) } }
async function restore(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.contactId)) return res.status(400).json({ status: 'error', message: 'Invalid contact ID.' }); try { const result = await restoreRecord({ kind: 'contacts', id: req.params.contactId, companyId: companyId(req) }); if (!result) return sendNotFound(res, 'Contact'); res.json(normalizeRecord(result)) } catch { res.status(500).json({ status: 'error', message: 'Unable to restore contact at this time.' }) } }
async function permanent(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.contactId)) return res.status(400).json({ status: 'error', message: 'Invalid contact ID.' }); try { const result = await permanentlyDeleteRecord({ kind: 'contacts', id: req.params.contactId, companyId: companyId(req) }); if (!result) return sendNotFound(res, 'Contact'); res.json({ status: 'success', message: 'Contact permanently deleted.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to permanently delete contact at this time.' }) } }
export default router
