import { applyOrder, endListPosition, endPosition } from '#shared/order'
import { productKey, type Item, type PatchItem, type Product, type ShoppingList } from '#shared/schemas'

/**
 * A change made on this device, kept in a queue until the server has it
 * (RF-30). Every operation is idempotent, so resending one is harmless.
 */
export type Op
  = | { kind: 'putList', id: string, name: string }
    | { kind: 'deleteList', id: string }
    | { kind: 'defaultList', listId: string }
    | { kind: 'put', id: string, body: { listId: string, name: string, quantity: number, checked: boolean, position?: number } }
    | { kind: 'patch', id: string, body: PatchItem }
    | { kind: 'delete', id: string }
    | { kind: 'clear', ids: string[] }
    | { kind: 'order', listId: string, ids: string[] }
    | { kind: 'forget', productId: string }

export type ListState = { lists: ShoppingList[], defaultListId: string | null, items: Item[], products: Product[] }

type Method = 'PUT' | 'PATCH' | 'DELETE' | 'POST'

/** The request that sends an operation to the API. */
export function request(op: Op): { path: string, method: Method, body?: unknown } {
  switch (op.kind) {
    case 'putList': return { path: `/api/lists/${op.id}`, method: 'PUT', body: { name: op.name } }
    case 'deleteList': return { path: `/api/lists/${op.id}`, method: 'DELETE' }
    case 'defaultList': return { path: '/api/default-list', method: 'PUT', body: { listId: op.listId } }
    case 'put': return { path: `/api/items/${op.id}`, method: 'PUT', body: op.body }
    case 'patch': return { path: `/api/items/${op.id}`, method: 'PATCH', body: op.body }
    case 'delete': return { path: `/api/items/${op.id}`, method: 'DELETE' }
    case 'clear': return { path: '/api/items/clear', method: 'POST', body: { ids: op.ids } }
    case 'order': return { path: '/api/order', method: 'PUT', body: { listId: op.listId, ids: op.ids } }
    case 'forget': return { path: `/api/products/${op.productId}`, method: 'DELETE' }
  }
}

/**
 * Applies an operation locally, the same way the server will, so the screen
 * shows the change at once. The server stays the reference: what it returns
 * replaces this state, with the still pending operations applied on top.
 */
export function applyOp(state: ListState, op: Op, at: string): ListState {
  const items = state.items
  switch (op.kind) {
    case 'putList': {
      if (state.lists.some(list => list.id === op.id)) {
        return { ...state, lists: state.lists.map(list => list.id === op.id ? { ...list, name: op.name } : list) }
      }
      const list = { id: op.id, name: op.name, position: endListPosition(state.lists), createdAt: at }
      return { ...state, lists: [...state.lists, list] }
    }
    case 'deleteList':
      // The last list is never deleted, as on the server.
      if (state.lists.length <= 1) return state
      return {
        ...state,
        lists: state.lists.filter(list => list.id !== op.id),
        items: items.filter(item => item.listId !== op.id),
        products: state.products.filter(product => product.listId !== op.id),
      }
    case 'defaultList':
      if (!state.lists.some(list => list.id === op.listId)) return state
      return { ...state, defaultListId: op.listId }
    case 'put': {
      const existing = items.find(item => item.id === op.id)
      if (existing) {
        const { listId: _, ...body } = op.body
        return { ...state, items: items.map(item => item.id === op.id ? patched(state, item, body, at) : item) }
      }
      if (!state.lists.some(list => list.id === op.body.listId)) return state
      const { position = endPosition(items, op.body.listId), ...body } = op.body
      const item: Item = { id: op.id, ...body, position, createdAt: at, updatedAt: at, checkedAt: body.checked ? at : null }
      return { ...state, items: [...items, item], products: remember(state.products, item.listId, item.name) }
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
      applyOrder(next, op.listId, op.ids)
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
    if (!patch.checked && patch.position === undefined) next.position = endPosition(state.items, item.listId)
  }
  return next
}

function definedOnly<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>
}

/** Local stand-in for the server's product memory; the server's version wins. */
function remember(products: Product[], listId: string, name: string): Product[] {
  const key = productKey(name)
  if (products.some(product => product.listId === listId && product.key === key)) return products
  const at = new Date().toISOString()
  return [...products, { id: `local-${listId}-${key}`, listId, name, key, uses: 1, lastUsedAt: at }]
}

/** Items of one list: pending in their order (RF-15), then the ones in the cart, last checked first (RF-11). */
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
