import type { ErrorCode, Problem } from '#shared/schemas'

type Options = {
  method?: 'GET' | 'PUT' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
}

/** Error returned by the API, or a network failure (`status` 0). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'network_error',
    readonly problem?: Problem,
  ) {
    super(problem?.detail ?? code)
    this.name = 'ApiError'
  }
}

/** Calls the API. Data changes always go as JSON, as the server requires (RNF-11). */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const method = options.method ?? 'GET'
  const headers: Record<string, string> = { accept: 'application/json' }
  if (method !== 'GET') headers['content-type'] = 'application/json'

  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      cache: 'no-store',
      body: options.body === undefined ? (method === 'GET' ? undefined : '{}') : JSON.stringify(options.body),
    })
  }
  catch {
    throw new ApiError(0, 'network_error')
  }

  if (response.status === 204) return undefined as T
  const text = await response.text()
  let data: unknown
  try {
    data = text ? JSON.parse(text) : undefined
  }
  catch {
    // A proxy or captive portal answered with something that is not JSON.
    throw new ApiError(0, 'network_error')
  }
  if (!response.ok) {
    const problem = data as Problem | undefined
    throw new ApiError(response.status, problem?.code ?? 'internal_error', problem)
  }
  return data as T
}
