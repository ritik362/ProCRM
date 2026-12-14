import mongoose from 'mongoose'

const sha256HashPattern = /^[a-f0-9]{64}$/

const authSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    // Store only a SHA-256 digest of a high-entropy refresh-token identifier.
    // The raw refresh token must never be assigned to or persisted by this model.
    tokenHash: {
      type: String,
      required: true,
      select: false,
      minlength: 64,
      maxlength: 64,
      match: sha256HashPattern,
      unique: true,
    },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date },
    rotatedToSessionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AuthSession',
    },
  },
  { timestamps: true },
)

authSessionSchema.index({ userId: 1, expiresAt: 1 })

const AuthSession = mongoose.models.AuthSession || mongoose.model('AuthSession', authSessionSchema)

export default AuthSession
