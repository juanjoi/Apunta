import { describe, expect, it } from 'vitest'
import { isOriginAllowed, parseAllowedOrigins } from '../server/http/origin'

describe('isOriginAllowed', () => {
  it('allows requests without Origin, from non-browser clients', () => {
    expect(isOriginAllowed(undefined, 'casa.local', [])).toBe(true)
  })

  it('compares with the request host when nothing is configured', () => {
    expect(isOriginAllowed('http://casa.local', 'casa.local', [])).toBe(true)
    expect(isOriginAllowed('http://casa.local:8080', 'casa.local:8080', [])).toBe(true)
    expect(isOriginAllowed('https://evil.example', 'casa.local', [])).toBe(false)
    expect(isOriginAllowed('null', 'casa.local', [])).toBe(false)
  })

  it('uses the configured list when there is one', () => {
    const allowed = parseAllowedOrigins('http://casa.local, https://vpn.example.org/')
    expect(allowed).toEqual(['http://casa.local', 'https://vpn.example.org'])
    expect(isOriginAllowed('https://vpn.example.org', 'internal:3000', allowed)).toBe(true)
    expect(isOriginAllowed('http://internal:3000', 'internal:3000', allowed)).toBe(false)
  })
})
