/**
 * Whether a request `Origin` may change data (RNF-11). With a configured list,
 * the origin must be in it; otherwise it must match the host of the request.
 * Requests without `Origin` come from non-browser clients and are allowed: the
 * required JSON content type already stops cross-site forms.
 */
export function isOriginAllowed(origin: string | undefined, host: string | undefined, allowed: string[]): boolean {
  if (!origin) return true
  let url: URL
  try {
    url = new URL(origin)
  }
  catch {
    return false
  }
  if (allowed.length > 0) return allowed.includes(url.origin)
  return url.host === host
}

export function parseAllowedOrigins(value: string): string[] {
  return value
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
    .map(origin => new URL(origin).origin)
}
