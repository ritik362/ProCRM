import mongoose from 'mongoose'

const activitySchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    date: { type: String, required: true, trim: true, maxlength: 60 },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 500 },
  },
  { _id: false },
)

const customerSchema = new mongoose.Schema(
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
    address: { type: String, required: true, trim: true, maxlength: 240 },
    customerType: {
      type: String,
      required: true,
      enum: ['Individual', 'Business', 'Enterprise'],
    },
    status: {
      type: String,
      required: true,
      enum: ['Active', 'At risk', 'Inactive'],
    },
    createdDate: { type: String, required: true, trim: true, maxlength: 40 },
    notes: { type: String, trim: true, maxlength: 1000, default: '' },
    activity: { type: [activitySchema], default: [] },
  },
  { timestamps: true },
)

customerSchema.index({ companyId: 1, deletedAt: 1, createdAt: -1 })
customerSchema.index({ companyId: 1, deletedAt: 1, status: 1 })

const Customer = mongoose.models.Customer || mongoose.model('Customer', customerSchema)

export default Customer
