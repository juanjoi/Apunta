import type { ErrorCode } from '#shared/schemas'

/** Domain error, turned into an RFC 9457 problem by the HTTP layer. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export const notFound = (code: ErrorCode, what: string) => new AppError(404, code, `${what} not found`)
export const conflict = (code: ErrorCode, message: string) => new AppError(409, code, message)
export const badRequest = (code: ErrorCode, message: string) => new AppError(400, code, message)
