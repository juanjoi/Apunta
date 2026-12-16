import { describe, expect, it } from 'vitest'
import { idSchema } from '#shared/schemas'
import { ulid } from '../shared/ulid'

describe('ulid', () => {
  it('generates valid, unique ids sorted by creation', () => {
    const ids = Array.from({ length: 1000 }, () => ulid())
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every(id => idSchema.safeParse(id).success)).toBe(true)
    expect(ids.toSorted()).toEqual(ids)
  })

  it('encodes the timestamp first', () => {
    const now = ulid()
    const later = ulid(Date.now() + 86_400_000)
    expect(later.slice(0, 10) > now.slice(0, 10)).toBe(true)
    expect(later.slice(10)).toHaveLength(16)
  })
})
