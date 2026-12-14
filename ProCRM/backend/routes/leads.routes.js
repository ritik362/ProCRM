import { Router } from 'express'
import mongoose from 'mongoose'
import { authenticate } from '../middleware/authenticate.js'
import { authorizeRoles } from '../middleware/authorizeRoles.js'
import { requireCompanyContext } from '../middleware/requireCompanyContext.js'
import Lead from '../models/Lead.js'
import { permanentlyDeleteRecord, restoreRecord, softDeleteRecord } from '../services/crmRecords.service.js'
import { editable, normalizeRecord, sendNotFound, sendValidationError } from '../services/crmRouteHelpers.js'

const router = Router()
const tenantId = (request) => request.tenant.companyId
const editableFields = ['name', 'email', 'phone', 'company', 'source', 'status', 'assignedTo', 'notes']
router.use('/leads', authenticate, requireCompanyContext)

router.get('/leads/deleted', authorizeRoles('admin', 'manager'), async (req, res) => {
  try { const records = await Lead.find({ companyId: tenantId(req), deletedAt: { $ne: null } }).sort({ deletedAt: -1 }).lean(); res.json(records.map(normalizeRecord)) }
  catch { res.status(500).json({ status: 'error', message: 'Unable to retrieve leads from the database.' }) }
})
router.get('/leads', async (req, res) => {
  try { const records = await Lead.find({ companyId: tenantId(req), deletedAt: null }).sort({ createdAt: -1 }).lean(); res.json(records.map(normalizeRecord)) }
  catch { res.status(500).json({ status: 'error', message: 'Unable to retrieve leads from the database.' }) }
})
router.post('/leads', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  const body = req.body ?? {}
  const createdDate = typeof body.createdDate === 'string' && body.createdDate.trim() ? body.createdDate : new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).format(new Date())
  const record = new Lead({ ...editable(body, editableFields), companyId: tenantId(req), createdDate })
  try { await record.validate(); await record.save(); res.status(201).json(normalizeRecord(record)) }
  catch (error) { if (error.name === 'ValidationError') return sendValidationError(res, error, 'Lead'); res.status(500).json({ status: 'error', message: 'Unable to create lead at this time.' }) }
})
router.put('/leads/:id', authorizeRoles('admin', 'manager', 'employee'), async (req, res) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid lead ID.' })
  try {
    const record = await Lead.findOne({ _id: req.params.id, companyId: tenantId(req), deletedAt: null })
    if (!record) return sendNotFound(res, 'Lead')
    record.set(editable(req.body ?? {}, editableFields)); await record.validate(); await record.save(); res.json(normalizeRecord(record))
  } catch (error) { if (error.name === 'ValidationError') return sendValidationError(res, error, 'Lead'); res.status(500).json({ status: 'error', message: 'Unable to update lead at this time.' }) }
})
router.delete('/leads/:id/permanent', authorizeRoles('admin'), async (req, res) => permanent(req, res))
router.post('/leads/:id/restore', authorizeRoles('admin', 'manager'), async (req, res) => restore(req, res))
router.delete('/leads/:id', authorizeRoles('admin', 'manager'), async (req, res) => softDelete(req, res))

async function softDelete(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid lead ID.' }); try { const result = await softDeleteRecord({ kind: 'leads', id: req.params.id, companyId: tenantId(req), userId: req.auth.userId }); if (!result) return sendNotFound(res, 'Lead'); res.json({ status: 'success', message: 'Lead deleted successfully.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to delete lead at this time.' }) } }
async function restore(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid lead ID.' }); try { const result = await restoreRecord({ kind: 'leads', id: req.params.id, companyId: tenantId(req) }); if (!result) return sendNotFound(res, 'Lead'); res.json(normalizeRecord(result)) } catch { res.status(500).json({ status: 'error', message: 'Unable to restore lead at this time.' }) } }
async function permanent(req, res) { if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ status: 'error', message: 'Invalid lead ID.' }); try { const result = await permanentlyDeleteRecord({ kind: 'leads', id: req.params.id, companyId: tenantId(req) }); if (!result) return sendNotFound(res, 'Lead'); res.json({ status: 'success', message: 'Lead permanently deleted.' }) } catch { res.status(500).json({ status: 'error', message: 'Unable to permanently delete lead at this time.' }) } }
export default router
