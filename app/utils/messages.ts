import type { ErrorCode } from '#shared/schemas'
import { ApiError } from './api'

const MESSAGES: Record<ErrorCode | 'network_error', string> = {
  validation_failed: 'Hay datos no válidos: el cambio no se ha guardado.',
  not_found: 'Ya no está en la lista.',
  list_not_found: 'Esa lista ya no existe.',
  last_list: 'Tiene que quedar al menos una lista.',
  method_not_allowed: 'Operación no permitida.',
  unsupported_media_type: 'Petición no válida.',
  origin_not_allowed: 'Petición rechazada por venir de otro origen.',
  internal_error: 'Error inesperado del servidor.',
  network_error: 'Sin conexión.',
}

/** Spanish text for an error, from its stable code. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return MESSAGES[error.code] ?? MESSAGES.internal_error
  return MESSAGES.internal_error
}
