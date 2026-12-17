import { describe, expect, it } from 'vitest'
import type { Item, Product, ShoppingList } from '#shared/schemas'
import { applyOp, moveTo, request, sortItems, suggest, type ListState } from '../app/utils/ops'

const at = '2026-12-15T10:00:00.000Z'
const ID = (n: number) => `01JF${String(n).padStart(22, '0')}`
const LIST = ID(900)
const OTHER = ID(901)
const lists: ShoppingList[] = [
  { id: LIST, name: 'Compra', position: 1, createdAt: at },
  { id: OTHER, name: 'Farmacia', position: 2, createdAt: at },
]

function item(n: number, name: string, extra: Partial<Item> = {}): Item {
  return { id: ID(n), listId: LIST, name, quantity: 1, checked: false, position: n, createdAt: at, updatedAt: at, checkedAt: null, ...extra }
}

function product(name: string, uses: number, key = name.toLowerCase()): Product {
  return { id: ID(uses + 100), listId: LIST, name, key, uses, lastUsedAt: at }
}

const empty: ListState = { lists, defaultListId: null, items: [], products: [] }

describe('applyOp', () => {
  it('adds an item and remembers the product locally', () => {
    const state = applyOp(empty, { kind: 'put', id: ID(1), body: { listId: LIST, name: 'Pan', quantity: 2, checked: false } }, at)
    expect(state.items).toEqual([item(1, 'Pan', { quantity: 2 })])
    const next = applyOp(state, { kind: 'put', id: ID(5), body: { listId: LIST, name: 'Sal', quantity: 1, checked: false } }, at)
    expect(next.items[1]!.position).toBe(2)
    expect(state.products.map(p => p.key)).toEqual(['pan'])
  })

  it('checks, unchecks, edits and deletes', () => {
    let state: ListState = { lists, defaultListId: null, items: [item(1, 'Pan')], products: [] }
    state = applyOp(state, { kind: 'patch', id: ID(1), body: { checked: true } }, '2026-12-15T11:00:00.000Z')
    expect(state.items[0]).toMatchObject({ checked: true, checkedAt: '2026-12-15T11:00:00.000Z' })
    state = applyOp(state, { kind: 'patch', id: ID(1), body: { listId: LIST, name: 'Pan integral', quantity: undefined } }, at)
    expect(state.items[0]).toMatchObject({ name: 'Pan integral', quantity: 1, checked: true })
    state = applyOp(state, { kind: 'patch', id: ID(1), body: { quantity: 4 } }, at)
    expect(state.items[0]!.quantity).toBe(4)
    state = applyOp(state, { kind: 'delete', id: ID(1) }, at)
    expect(state.items).toEqual([])
  })

  it('clears only checked items among the given ids', () => {
    const state: ListState = { lists, defaultListId: null, items: [item(1, 'A', { checked: true }), item(2, 'B'), item(3, 'C', { checked: true })], products: [] }
    const next = applyOp(state, { kind: 'clear', ids: [ID(1), ID(2)] }, at)
    expect(next.items.map(i => i.name)).toEqual(['B', 'C'])
  })

  it('does not change the original state', () => {
    const state: ListState = { lists, defaultListId: null, items: [item(1, 'Pan')], products: [] }
    applyOp(state, { kind: 'patch', id: ID(1), body: { checked: true } }, at)
    expect(state.items[0]!.checked).toBe(false)
  })
})

describe('lists (RF-40)', () => {
  it('positions and remembers per list', () => {
    let state = applyOp(empty, { kind: 'put', id: ID(1), body: { listId: LIST, name: 'Pan', quantity: 1, checked: false } }, at)
    state = applyOp(state, { kind: 'put', id: ID(2), body: { listId: OTHER, name: 'Pan', quantity: 1, checked: false } }, at)
    expect(state.items.map(i => i.position)).toEqual([1, 1])
    expect(state.products.map(p => p.listId)).toEqual([LIST, OTHER])
  })

  it('creates, renames and deletes a list with its items', () => {
    let state = applyOp(empty, { kind: 'putList', id: ID(902), name: 'Casa' }, at)
    expect(state.lists.map(l => [l.name, l.position])).toEqual([['Compra', 1], ['Farmacia', 2], ['Casa', 3]])
    state = applyOp(state, { kind: 'putList', id: ID(902), name: 'Hogar' }, at)
    state = applyOp(state, { kind: 'put', id: ID(1), body: { listId: ID(902), name: 'Lejía', quantity: 1, checked: false } }, at)
    state = applyOp(state, { kind: 'deleteList', id: ID(902) }, at)
    expect(state.lists.map(l => l.name)).toEqual(['Compra', 'Farmacia'])
    expect(state.items).toEqual([])
    expect(state.products).toEqual([])
  })

  it('never deletes the last list nor adds to a missing one', () => {
    const one: ListState = { lists: [lists[0]!], defaultListId: null, items: [], products: [] }
    expect(applyOp(one, { kind: 'deleteList', id: LIST }, at).lists).toHaveLength(1)
    expect(applyOp(one, { kind: 'put', id: ID(1), body: { listId: OTHER, name: 'X', quantity: 1, checked: false } }, at).items).toEqual([])
  })

  it('marks an existing list as the default one', () => {
    expect(applyOp(empty, { kind: 'defaultList', listId: OTHER }, at).defaultListId).toBe(OTHER)
    expect(applyOp(empty, { kind: 'defaultList', listId: ID(999) }, at).defaultListId).toBeNull()
  })

  it('reorders only within its list', () => {
    const state: ListState = { lists, defaultListId: null, items: [item(1, 'A'), item(2, 'B'), item(3, 'Z', { listId: OTHER, position: 1 })], products: [] }
    const next = applyOp(state, { kind: 'order', listId: LIST, ids: [ID(2), ID(1)] }, at)
    expect(next.items.find(i => i.id === ID(3))!.position).toBe(1)
    expect(sortItems(next.items.filter(i => i.listId === LIST)).pending.map(i => i.name)).toEqual(['B', 'A'])
  })
})

describe('order (RF-15)', () => {
  const three = () => ({ lists, defaultListId: null, items: [item(1, 'A'), item(2, 'B'), item(3, 'C')], products: [] })
  const names = (state: ListState) => sortItems(state.items).pending.map(i => i.name)

  it('moves an item to another place', () => {
    const state = three()
    const ids = moveTo(sortItems(state.items).pending, ID(3), 0)
    expect(names(applyOp(state, { kind: 'order', listId: LIST, ids }, at))).toEqual(['C', 'A', 'B'])
    expect(names(state)).toEqual(['A', 'B', 'C'])
  })

  it('keeps items missing from the order after the given ones', () => {
    const state = three()
    expect(names(applyOp(state, { kind: 'order', listId: LIST, ids: [ID(2)] }, at))).toEqual(['B', 'A', 'C'])
  })

  it('sends an item back from the cart to the end', () => {
    const state: ListState = { lists, defaultListId: null, items: [item(1, 'A', { checked: true }), item(2, 'B'), item(3, 'C')], products: [] }
    expect(names(applyOp(state, { kind: 'patch', id: ID(1), body: { checked: false } }, at))).toEqual(['B', 'C', 'A'])
  })

  it('puts an undone item back in its place', () => {
    const state: ListState = { lists, defaultListId: null, items: [item(1, 'A'), item(3, 'C')], products: [] }
    const next = applyOp(state, { kind: 'put', id: ID(2), body: { listId: LIST, name: 'B', quantity: 1, checked: false, position: 2 } }, at)
    expect(names(next)).toEqual(['A', 'B', 'C'])
  })
})

describe('request', () => {
  it('maps each operation to its API call', () => {
    expect(request({ kind: 'delete', id: ID(1) })).toEqual({ path: `/api/items/${ID(1)}`, method: 'DELETE' })
    expect(request({ kind: 'clear', ids: [ID(1)] })).toEqual({ path: '/api/items/clear', method: 'POST', body: { ids: [ID(1)] } })
    expect(request({ kind: 'forget', productId: ID(2) }).path).toBe(`/api/products/${ID(2)}`)
  })
})

describe('sortItems', () => {
  it('lists pending by position and the cart by last checked', () => {
    const { pending, checked } = sortItems([
      item(1, 'B', { position: 2 }),
      item(2, 'A', { position: 1 }),
      item(3, 'X', { checked: true, checkedAt: '2026-12-15T10:05:00.000Z' }),
      item(4, 'Y', { checked: true, checkedAt: '2026-12-15T10:06:00.000Z' }),
    ])
    expect(pending.map(i => i.name)).toEqual(['A', 'B'])
    expect(checked.map(i => i.name)).toEqual(['Y', 'X'])
  })
})

describe('suggest', () => {
  const products = [product('Leche', 5), product('Lechuga', 2), product('Pan', 9), product('Café con leche', 1, 'cafe con leche')]

  it('puts matches that start with the text first, then the most used', () => {
    expect(suggest(products, [], 'lech').map(p => p.name)).toEqual(['Leche', 'Lechuga', 'Café con leche'])
  })

  it('leaves out what is already pending, but not what is in the cart', () => {
    expect(suggest(products, [item(1, 'leche')], 'lech').map(p => p.name)).toEqual(['Lechuga', 'Café con leche'])
    expect(suggest(products, [item(1, 'Leche', { checked: true })], 'lech')[0]!.name).toBe('Leche')
  })

  it('suggests the usual ones with no text', () => {
    expect(suggest(products, [], '', 2).map(p => p.name)).toEqual(['Pan', 'Leche'])
  })

  it('ignores accents in what is typed', () => {
    expect(suggest(products, [], 'CAFÉ').map(p => p.name)).toEqual(['Café con leche'])
  })
})
