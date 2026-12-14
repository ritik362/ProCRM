import mongoose from 'mongoose'

const companyMembershipSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Company',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'manager', 'employee'],
      required: true,
    },
    status: {
      type: String,
      enum: ['invited', 'active', 'suspended'],
      default: 'invited',
      required: true,
    },
    invitedByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    acceptedAt: { type: Date },
    invitationExpiresAt: { type: Date },
  },
  { timestamps: true },
)

companyMembershipSchema.index({ companyId: 1, userId: 1 }, { unique: true })
companyMembershipSchema.index({ userId: 1, status: 1 })

const CompanyMembership = mongoose.models.CompanyMembership ||
  mongoose.model('CompanyMembership', companyMembershipSchema)

export default CompanyMembership
