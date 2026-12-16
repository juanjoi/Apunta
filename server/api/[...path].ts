import { AppError } from '../domain/errors'
import { defineApiHandler } from '../http/handler'

/** Unknown API routes answer a 404 problem instead of the SPA. */
export default defineApiHandler(() => {
  throw new AppError(404, 'not_found', 'Unknown API route')
})
