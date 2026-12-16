import { defineEventHandler, getRequestHeader, getRequestHost } from 'h3'
import { AppError } from '../domain/errors'
import { sendProblem } from '../http/handler'
import { isOriginAllowed, parseAllowedOrigins } from '../http/origin'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])
let allowedOrigins: string[] | null = null

/** Rejects data changes that do not come as JSON from an allowed origin (RNF-11). */
export default defineEventHandler((event) => {
  if (!event.path.startsWith('/api/') || SAFE_METHODS.has(event.method)) return

  const contentType = getRequestHeader(event, 'content-type') ?? ''
  if (!/^application\/json\b/i.test(contentType)) {
    return sendProblem(event, new AppError(415, 'unsupported_media_type', 'Content-Type must be application/json'))
  }

  allowedOrigins ??= parseAllowedOrigins(useRuntimeConfig().allowedOrigins)
  const origin = getRequestHeader(event, 'origin')
  const host = getRequestHost(event, { xForwardedHost: true })
  if (!isOriginAllowed(origin, host, allowedOrigins)) {
    return sendProblem(event, new AppError(403, 'origin_not_allowed', 'Origin not allowed'))
  }
})
