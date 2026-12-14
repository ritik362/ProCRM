export function normalizeRecord(record) {
  const document = typeof record.toObject === 'function' ? record.toObject() : record
  const { _id, __v, deletionBatchId, ...fields } = document
  return { id: _id.toString(), ...fields }
}

export function sendValidationError(response, error, label) {
  response.status(400).json({
    status: 'error',
    message: `${label} validation failed.`,
    errors: Object.fromEntries(
      Object.entries(error.errors).map(([field, fieldError]) => [field, fieldError.message]),
    ),
  })
}

export function sendNotFound(response, label) {
  response.status(404).json({ status: 'error', message: `${label} not found.` })
}

export function editable(body, fields) {
  return Object.fromEntries(fields.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]]))
}
