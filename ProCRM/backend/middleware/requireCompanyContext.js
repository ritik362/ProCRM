import mongoose from 'mongoose'
import Company from '../models/Company.js'
import CompanyMembership from '../models/CompanyMembership.js'

function sendCompanyUnavailable(response) {
  response.status(404).json({
    status: 'error',
    message: 'Company access was not found.',
  })
}

export async function requireCompanyContext(request, response, next) {
  if (!request.auth?.userId) {
    response.status(401).json({ status: 'error', message: 'Authentication is required.' })
    return
  }

  const selectedCompanyId = request.get('x-company-id')?.trim()
  if (!selectedCompanyId || !mongoose.isObjectIdOrHexString(selectedCompanyId)) {
    response.status(400).json({
      status: 'error',
      message: 'A valid X-Company-Id header is required.',
    })
    return
  }

  try {
    const membership = await CompanyMembership.findOne({
      userId: request.auth.userId,
      companyId: selectedCompanyId,
      status: 'active',
    })
    if (
      !membership ||
      membership.status !== 'active' ||
      membership.userId.toString() !== request.auth.userId ||
      membership.companyId.toString() !== selectedCompanyId
    ) {
      sendCompanyUnavailable(response)
      return
    }

    const company = await Company.findOne({
      _id: selectedCompanyId,
      status: 'active',
    })
    if (!company || company.status !== 'active' || company._id.toString() !== selectedCompanyId) {
      sendCompanyUnavailable(response)
      return
    }

    request.tenant = Object.freeze({
      companyId: company._id.toString(),
      company: {
        id: company._id.toString(),
        name: company.name,
        slug: company.slug,
      },
      membershipId: membership._id.toString(),
      role: membership.role,
    })
    next()
  } catch (error) {
    console.error(`Company context verification failed: ${error?.name || 'Error'}.`)
    response.status(500).json({
      status: 'error',
      message: 'Company access could not be verified at this time.',
    })
  }
}

export default requireCompanyContext
