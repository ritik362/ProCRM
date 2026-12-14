function errorHandler(error, request, response, next) {
  if (response.headersSent) {
    return next(error)
  }

  const statusCode = Number.isInteger(error.statusCode)
    ? error.statusCode
    : Number.isInteger(error.status)
      ? error.status
      : 500
  const message = statusCode >= 500 ? 'Internal server error.' : error.message

  if (statusCode >= 500) {
    console.error(`Unhandled request error: ${error.name || 'Error'}.`)
  }

  response.status(statusCode).json({
    status: 'error',
    message,
  })
}

export default errorHandler
