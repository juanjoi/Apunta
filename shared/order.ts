import type { Item } from './schemas'

/** Position after the last pending item of a list. */
export function endPosition(items: Item[], listId: string): number {
  return items.reduce((max, item) => item.checked || item.listId !== listId ? max : Math.max(max, item.position), 0) + 1
}

/**
 * Renumbers the pending items of a list 1, 2, 3… following `ids`; the ones
 * not listed go after, in their current order. Shared by the server and the
 * app, so both show the same order.
 */
export function applyOrder(items: Item[], listId: string, ids: string[]): void {
  const rank = new Map(ids.map((id, index) => [id, index]))
  const pending = items.filter(item => !item.checked && item.listId === listId)
    .sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity)
      || a.position - b.position
      || a.createdAt.localeCompare(b.createdAt))
  pending.forEach((item, index) => {
    item.position = index + 1
  })
}

/** The default list if it still exists; otherwise the first one (RF-44). */
export function resolveDefault(lists: { id: string, position: number }[], defaultListId: string | null): string | null {
  if (lists.some(list => list.id === defaultListId)) return defaultListId
  return [...lists].sort((a, b) => a.position - b.position)[0]?.id ?? null
}

/** Position after the last list, for the selector. */
export function endListPosition(lists: { position: number }[]): number {
  return lists.reduce((max, list) => Math.max(max, list.position), 0) + 1
}
