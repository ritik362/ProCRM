import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { requireCompanyContext } from '../middleware/requireCompanyContext.js'
import Customer from '../models/Customer.js'
import { permanentlyDeleteRecord, restoreRecord, softDeleteRecord } from '../services/crmRecords.service.js'
import { editable, normalizeRecord, sendNotFound, sendValidationError } from '../services/crmRouteHelpers.js'

const router = Router()
const tenantId = (req) => req.tenant.companyId
const fields = ['name', 'email', 'phone', 'company', 'address', 'customerType', 'status', 'notes']
router.use('/customers', authenticate, requireCompanyContext)
router.get('/customers/deleted', authorizeRoles('admin', 'manager'), async (req, res) => { try { const rows = await Customer.find({ companyId: tenantId(req), deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).lean(); res.json(rows.map(normalizeRecord)) } catch { res.status(500).json({ status: 'error', message: 'Unable to retrieve customers from the database.' }) } })
router.get('/customers', async (req, res) => { try { const rows = await Customer.find({ companyId: tenantId(req), deletedAt: null }).sort({ createdAt: -1 }).lean(); res.json(rows.map(normalizeRecord)) } catch { res.status(500).json({ status: 'error', message: 'Unable to retrieve customers from the database.' }) } })
router.post('/customers', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  const body = req.body ?? {}; const now = new Date()
  const createdDate = typeof body.createdDate === 'string' && body.createdDate.trim() ? body.createdDate : new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(now)
  const activityDate = new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(now)
  const record = new Customer({ ...editable(body, fields), companyId: tenantId(req), createdDate, activity: [{ id: randomUUID(), date: activityDate, title: 'Customer added', description: 'Customer profile created in ProCRM.' }] })
  try { await record.validate(); await record.save(); res.status(201).json(normalizeRecord(record)) } catch (error) { if (error.name === 'ValidationError') return sendValidationError(res, error, 'Customer'); res.status(500).json({ status: 'error', message: 'Unable to create customer at this time.' }) }
})
router.put('/customers/:id', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid customer ID.' })
  try { const record = await Customer.findOne({ _id: req.params.id, companyId: tenantId(req), deletedAt: null }); if (!record) return sendNotFound(res, 'Customer'); record.set(editable(req.body ?? {}, fields)); record.activity.push({ id: randomUUID(), date: new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date()), title: 'Details Updated', description: 'Customer details were updated.' }); await record.validate(); await record.save(); res.json(normalizeRecord(record)) } catch (error) { if (error.name === 'ValidationError') return sendValidationError(res, error, 'Customer'); res.status(500).json({ status: 'error', message: 'Unable to update customer at this time.' }) }
})
router.delete('/customers/:id/permanent', authorizeRoles('admin'), (req, res) => permanent(req, res))
router.post('/customers/:id/restore', authorizeRoles('admin', 'manager'), (req, res) => restore(req, res))
router.delete('/customers/:id', authorizeRoles('admin', 'manager'), (req, res) => softDelete(req, res))
async function softDelete(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid customer ID.' }); try { const result = await softDeleteRecord({ kind: 'customers', id: req.params.id, companyId: tenantId(req), userId: req.auth.userId }); if (!result) return sendNotFound(res, 'Customer'); res.json({ status: 'success', message: 'Customer deleted successfully.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to delete customer at this time.' }) } }
async function restore(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid customer ID.' }); try { const result = await restoreRecord({ kind: 'customers', id: req.params.id, companyId: tenantId(req) }); if (!result) return sendNotFound(res, 'Customer'); res.json(normalizeRecord(result)) } catch { res.status(500).json({ status: 'error', message: 'Unable to restore customer at this time.' }) } }
async function permanent(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid customer ID.' }); try { const result = await permanentlyDeleteRecord({ kind: 'customers', id: req.params.id, companyId: tenantId(req) }); if (!result) return sendNotFound(res, 'Customer'); res.json({ status: 'success', message: 'Customer permanently deleted.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to permanently delete customer at this time.' }) } }
export default router
