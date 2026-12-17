import { LIMITS, SCHEMA_VERSION } from '#shared/schemas'
import { ulid } from '#shared/ulid'
import { FIRST_LIST_NAME } from './types'

type Raw = Record<string, unknown> & { schemaVersion?: number }
type RawItem = Record<string, unknown>

/**
 * Brings a data file written by an older version up to the current schema.
 * Each step takes the data from one version to the next.
 */
export function migrate(raw: unknown): { data: unknown, migrated: boolean } {
  const data = structuredClone(raw) as Raw
  const from = data?.schemaVersion
  if (typeof from !== 'number' || from >= SCHEMA_VERSION) return { data, migrated: false }
  if (from < 2) toV2(data)
  if (from < 3) toV3(data)
  data.schemaVersion = SCHEMA_VERSION
  return { data, migrated: true }
}

/**
 * v2: the quantity becomes a whole number (RF-16), items get a position
 * (RF-15) and suggestions no longer keep a quantity.
 */
function toV2(data: Raw) {
  const items = Array.isArray(data.items) ? data.items as RawItem[] : []
  const byDate = [...items].sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
  byDate.forEach((item, index) => {
    item.position ??= index + 1
    item.quantity = toNumber(item.quantity)
  })
  if (Array.isArray(data.products)) {
    for (const product of data.products as RawItem[]) delete product.lastQuantity
  }
}

/** v3: several lists (RF-40). Everything so far goes to a first list. */
function toV3(data: Raw) {
  const id = ulid()
  data.lists = [{ id, name: FIRST_LIST_NAME, position: 1, createdAt: new Date().toISOString() }]
  data.defaultListId = id
  for (const key of ['items', 'products']) {
    if (!Array.isArray(data[key])) continue
    for (const entry of data[key] as RawItem[]) entry.listId = id
  }
}

/** "2 barras" → 2, "1 kg" → 1, "la grande" or nothing → 1. */
export function toNumber(value: unknown): number {
  const match = /\d+/.exec(String(value ?? ''))
  const number = match ? Number(match[0]) : 1
  return Math.min(Math.max(number, 1), LIMITS.quantity)
}
