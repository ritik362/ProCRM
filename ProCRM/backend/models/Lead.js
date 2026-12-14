import mongoose from 'mongoose'

const leadSchema = new mongoose.Schema(
  {
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    deletionBatchId: { type: String, default: null, select: false },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 160,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    company: { type: String, required: true, trim: true, maxlength: 120 },
    source: {
      type: String,
      required: true,
      enum: ['Website', 'Referral', 'LinkedIn', 'Event', 'Email campaign', 'Partner'],
    },
    status: {
      type: String,
      required: true,
      enum: ['New', 'Contacted', 'Interested', 'Qualified', 'Converted', 'Lost'],
    },
    assignedTo: {
      type: String,
      required: true,
      enum: ['Alex Morgan', 'Jordan Lee', 'Sam Rivera', 'Taylor Kim'],
    },
    createdDate: { type: String, required: true, trim: true, maxlength: 40 },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
  },
  { timestamps: true },
)

leadSchema.index({ companyId: 1, deletedAt: 1, createdAt: -1 })
leadSchema.index({ companyId: 1, deletedAt: 1, status: 1 })

const Lead = mongoose.models.Lead || mongoose.model('Lead', leadSchema)

export default Lead
