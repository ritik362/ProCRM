import mongoose from 'mongoose'
import Lead from './Lead.js'

const salesRepOptions = Lead.schema.path('assignedTo').enumValues

const taskSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    deletionBatchId: { type: String, default: null, select: false },
    title: { type: String, required: true, trim: true, maxlength: 150 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    priority: {
      type: String,
      enum: ['Low', 'Medium', 'High'],
      default: 'Medium',
    },
    status: {
      type: String,
      enum: ['Pending', 'In Progress', 'Completed'],
      default: 'Pending',
    },
    dueDate: { type: Date },
    assignee: { type: String, trim: true, enum: salesRepOptions },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
    },
    leadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Lead',
      validate: {
        validator(leadId) {
          return !leadId || !this.customerId
        },
        message: 'A task can be linked to a Customer or a Lead, not both.',
      },
    },
  },
  { timestamps: true },
)

taskSchema.index({ companyId: 1, deletedAt: 1, createdAt: -1 })
taskSchema.index({ companyId: 1, deletedAt: 1, status: 1, priority: 1 })
taskSchema.index({ companyId: 1, customerId: 1, deletedAt: 1 })
taskSchema.index({ companyId: 1, leadId: 1, deletedAt: 1 })

const Task = mongoose.models.Task || mongoose.model('Task', taskSchema)

export default Task
