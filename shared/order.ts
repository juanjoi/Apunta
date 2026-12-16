import type { Item } from './schemas'

/** Position after the last pending item. */
export function endPosition(data: { items: Item[] }): number {
  return data.items.reduce((max, item) => item.checked ? max : Math.max(max, item.position), 0) + 1
}

/**
 * Renumbers the pending items 1, 2, 3… following `ids`; the ones not listed
 * go after, in their current order. Shared by the server and the app,
 * so both show the same order.
 */
export function applyOrder(items: Item[], ids: string[]): void {
  const rank = new Map(ids.map((id, index) => [id, index]))
  const pending = items.filter(item => !item.checked)
    .sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity)
      || a.position - b.position
      || a.createdAt.localeCompare(b.createdAt))
  pending.forEach((item, index) => {
    item.position = index + 1
  })
}
