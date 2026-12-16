import { applyOrder, endPosition } from '#shared/order'
import { productKey, type Item, type PatchItem, type Product } from '#shared/schemas'

/**
 * A change made on this device, kept in a queue until the server has it
 * (RF-30). Every operation is idempotent, so resending one is harmless.
 */
export type Op
  = | { kind: 'put', id: string, body: { name: string, quantity: string, checked: boolean, position?: number } }
    | { kind: 'patch', id: string, body: PatchItem }
    | { kind: 'delete', id: string }
    | { kind: 'clear', ids: string[] }
    | { kind: 'order', ids: string[] }
    | { kind: 'forget', productId: string }

export type ListState = { items: Item[], products: Product[] }

/** The request that sends an operation to the API. */
export function request(op: Op): { path: string, method: 'PUT' | 'PATCH' | 'DELETE' | 'POST', body?: unknown } {
  switch (op.kind) {
    case 'put': return { path: `/api/items/${op.id}`, method: 'PUT', body: op.body }
    case 'patch': return { path: `/api/items/${op.id}`, method: 'PATCH', body: op.body }
    case 'delete': return { path: `/api/items/${op.id}`, method: 'DELETE' }
    case 'clear': return { path: '/api/items/clear', method: 'POST', body: { ids: op.ids } }
    case 'order': return { path: '/api/order', method: 'PUT', body: { ids: op.ids } }
    case 'forget': return { path: `/api/products/${op.productId}`, method: 'DELETE' }
  }
}

/**
 * Applies an operation locally, the same way the server will, so the list
 * shows the change at once. The server stays the reference: what it returns
 * replaces this state, with the still pending operations applied on top.
 */
export function applyOp(state: ListState, op: Op, at: string): ListState {
  const items = state.items
  switch (op.kind) {
    case 'put': {
      const existing = items.find(item => item.id === op.id)
      if (existing) return { ...state, items: items.map(item => item.id === op.id ? patched(state, item, op.body, at) : item) }
      const { position = endPosition(state), ...body } = op.body
      const item: Item = { id: op.id, ...body, position, createdAt: at, updatedAt: at, checkedAt: body.checked ? at : null }
      return { items: [...items, item], products: remember(state.products, item.name, item.quantity) }
    }
    case 'patch':
      return { ...state, items: items.map(item => item.id === op.id ? patched(state, item, op.body, at) : item) }
    case 'delete':
      return { ...state, items: items.filter(item => item.id !== op.id) }
    case 'clear': {
      const ids = new Set(op.ids)
      return { ...state, items: items.filter(item => !(item.checked && ids.has(item.id))) }
    }
    case 'order': {
      const next = items.map(item => ({ ...item }))
      applyOrder(next, op.ids)
      return { ...state, items: next }
    }
    case 'forget':
      return { ...state, products: state.products.filter(product => product.id !== op.productId) }
  }
}

function patched(state: ListState, item: Item, patch: PatchItem & { position?: number }, at: string): Item {
  const next = { ...item, ...definedOnly(patch), updatedAt: at }
  if (patch.checked !== undefined && patch.checked !== item.checked) {
    next.checkedAt = patch.checked ? at : null
    // Back from the cart, it goes to the end of the list, as on the server.
    if (!patch.checked && patch.position === undefined) next.position = endPosition(state)
  }
  return next
}

function definedOnly<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>
}

/** Local stand-in for the server's product memory; the server's version wins. */
function remember(products: Product[], name: string, quantity: string): Product[] {
  const key = productKey(name)
  if (products.some(product => product.key === key)) return products
  const at = new Date().toISOString()
  return [...products, { id: `local-${key}`, name, key, lastQuantity: quantity, uses: 1, lastUsedAt: at }]
}

/** Pending items in their order (RF-15), then the ones in the cart, last checked first (RF-11). */
export function sortItems(items: Item[]): { pending: Item[], checked: Item[] } {
  const pending = items.filter(item => !item.checked)
    .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
  const checked = items.filter(item => item.checked)
    .sort((a, b) => (b.checkedAt ?? '').localeCompare(a.checkedAt ?? ''))
  return { pending, checked }
}

/** Ids of the pending items after moving one of them to `index` (RF-15). */
export function moveTo(pending: Item[], id: string, index: number): string[] {
  const ids = pending.map(item => item.id).filter(other => other !== id)
  ids.splice(Math.max(0, Math.min(index, ids.length)), 0, id)
  return ids
}

/**
 * Suggestions for what is being typed (RF-20): products not already pending,
 * those that start with the text first, then the most used. With no text,
 * the usual ones.
 */
export function suggest(products: Product[], items: Item[], query: string, limit = 8): Product[] {
  const pending = new Set(items.filter(item => !item.checked).map(item => productKey(item.name)))
  const q = productKey(query)
  return products
    .filter(product => !pending.has(product.key) && product.key.includes(q) && product.key !== q)
    .map(product => ({ product, starts: product.key.startsWith(q) || product.key.includes(` ${q}`) }))
    .sort((a, b) => Number(b.starts) - Number(a.starts)
      || b.product.uses - a.product.uses
      || b.product.lastUsedAt.localeCompare(a.product.lastUsedAt))
    .slice(0, limit)
    .map(({ product }) => product)
}
