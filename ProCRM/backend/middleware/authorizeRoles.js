export const companyRoles = Object.freeze(['admin', 'manager', 'employee'])

export function authorizeRoles(...allowedRoles) {
  if (allowedRoles.length === 0 || allowedRoles.some((role) => !companyRoles.includes(role))) {
    throw new TypeError('authorizeRoles requires one or more valid company roles.')
  }

  const allowed = new Set(allowedRoles)
  return function authorizeCompanyRole(request, response, next) {
    if (!request.auth?.userId) {
      response.status(401).json({ status: 'error', message: 'Authentication is required.' })
      return
    }

    if (!request.tenant?.companyId) {
      response.status(400).json({ status: 'error', message: 'Company context is required.' })
      return
    }

    if (!allowed.has(request.tenant.role)) {
      response.status(403).json({ status: 'error', message: 'You do not have permission to perform this action.' })
      return
    }

    next()
  }
}

export default authorizeRoles
