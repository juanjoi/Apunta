import { beforeEach, describe, expect, it } from 'vitest'
import { productKey } from '#shared/schemas'
import { ulid } from '#shared/ulid'
import { AppError } from '../server/domain/errors'
import { MAX_PRODUCTS, Service } from '../server/domain/service'
import { MemoryStore } from '../server/storage/memory'

let clock: Date
let service: Service

const tick = (ms = 1000) => {
  clock = new Date(clock.getTime() + ms)
}

/** The list every new installation starts with. */
const L = () => service.state().lists[0]!.id

beforeEach(() => {
  clock = new Date('2026-12-15T10:00:00Z')
  service = new Service(new MemoryStore(), () => clock)
})

describe('lists (RF-40)', () => {
  it('starts with one list', () => {
    expect(service.state().lists.map(l => l.name)).toEqual(['Compra'])
  })

  it('creates and renames a list, idempotently', async () => {
    const id = ulid()
    expect((await service.putList(id, { name: ' Farmacia ' })).created).toBe(true)
    expect((await service.putList(id, { name: 'Farmacia' })).created).toBe(false)
    await service.putList(id, { name: 'Botica' })
    expect(service.state().lists.map(l => [l.name, l.position])).toEqual([['Compra', 1], ['Botica', 2]])
  })

  it('keeps items, order and products apart per list', async () => {
    const other = ulid()
    await service.putList(other, { name: 'Farmacia' })
    const [a, b, c] = [ulid(), ulid(), ulid()]
    await service.putItem(a, { listId: L(), name: 'Pan' })
    await service.putItem(b, { listId: L(), name: 'Leche' })
    await service.putItem(c, { listId: other, name: 'Pan' })
    await service.reorder({ listId: L(), ids: [b, a] })
    const { items, products } = service.state()
    expect(items.find(i => i.id === c)!.position).toBe(1)
    expect(items.find(i => i.id === b)!.position).toBeLessThan(items.find(i => i.id === a)!.position)
    expect(products.filter(p => p.key === 'pan').map(p => p.listId).sort()).toEqual([L(), other].sort())
  })

  it('marks a default list, and falls back to the first when it is deleted (RF-44)', async () => {
    const other = ulid()
    expect(service.state().defaultListId).toBe(L())
    await service.putList(other, { name: 'Farmacia' })
    await service.setDefaultList({ listId: other })
    expect(service.state().defaultListId).toBe(other)
    await service.deleteList(other)
    expect(service.state().defaultListId).toBe(L())
    await expect(service.setDefaultList({ listId: other })).rejects.toMatchObject({ status: 404, code: 'list_not_found' })
  })

  it('refuses an item for a list that does not exist', async () => {
    await expect(service.putItem(ulid(), { listId: ulid(), name: 'Pan' })).rejects.toMatchObject({ status: 404, code: 'list_not_found' })
  })

  it('deletes a list with its items and products, but never the last one (RF-43)', async () => {
    const other = ulid()
    await service.putList(other, { name: 'Farmacia' })
    await service.putItem(ulid(), { listId: other, name: 'Tiritas' })
    await service.deleteList(other)
    await service.deleteList(other)
    expect(service.state()).toMatchObject({ items: [], products: [] })
    await expect(service.deleteList(L())).rejects.toMatchObject({ status: 409, code: 'last_list' })
  })
})

describe('items', () => {
  it('creates an item with the id chosen by the client', async () => {
    const id = ulid()
    const { item, created } = await service.putItem(id, { listId: L(), name: ' Leche ', quantity: 6 })
    expect(created).toBe(true)
    expect(item).toMatchObject({ id, name: 'Leche', quantity: 6, checked: false, checkedAt: null })
    expect(service.state().items).toHaveLength(1)
  })

  it('replays the same put without duplicating (RF-30)', async () => {
    const id = ulid()
    await service.putItem(id, { listId: L(), name: 'Pan' })
    const again = await service.putItem(id, { listId: L(), name: 'Pan' })
    expect(again.created).toBe(false)
    expect(service.state().items).toHaveLength(1)
    expect(service.state().products[0]!.uses).toBe(1)
  })

  it('checks and unchecks, keeping when it was checked', async () => {
    const id = ulid()
    await service.putItem(id, { listId: L(), name: 'Huevos' })
    tick()
    const checked = await service.patchItem(id, { checked: true })
    expect(checked.checkedAt).toBe(clock.toISOString())

    tick()
    const same = await service.patchItem(id, { checked: true })
    expect(same.checkedAt).toBe(checked.checkedAt)

    const unchecked = await service.patchItem(id, { checked: false })
    expect(unchecked).toMatchObject({ checked: false, checkedAt: null })
  })

  it('adds one by default and changes the quantity (RF-16)', async () => {
    const id = ulid()
    const { item: added } = await service.putItem(id, { listId: L(), name: 'Tomate' })
    expect(added.quantity).toBe(1)
    const item = await service.patchItem(id, { name: 'Tomates', quantity: 3 })
    expect(item).toMatchObject({ name: 'Tomates', quantity: 3 })
  })

  it('refuses quantities that are not between 1 and 99', async () => {
    const id = ulid()
    await service.putItem(id, { listId: L(), name: 'Pan' })
    await expect(service.patchItem(id, { quantity: 0 } as never)).rejects.toThrow()
    await expect(service.putItem(ulid(), { listId: L(), name: 'Sal', quantity: 100 })).rejects.toThrow()
    await expect(service.putItem(ulid(), { listId: L(), name: 'Sal', quantity: 1.5 })).rejects.toThrow()
  })

  it('fails to patch an item that does not exist', async () => {
    await expect(service.patchItem(ulid(), { checked: true })).rejects.toBeInstanceOf(AppError)
  })

  it('deletes idempotently', async () => {
    const id = ulid()
    await service.putItem(id, { listId: L(), name: 'Sal' })
    await service.deleteItem(id)
    await service.deleteItem(id)
    expect(service.state().items).toHaveLength(0)
  })

  it('clears only the given items that are still checked (RF-13)', async () => {
    const [a, b, c] = [ulid(), ulid(), ulid()]
    await service.putItem(a, { listId: L(), name: 'Arroz', checked: true })
    await service.putItem(b, { listId: L(), name: 'Aceite', checked: true })
    await service.putItem(c, { listId: L(), name: 'Azúcar', checked: true })
    // Someone else unchecked b before the clear arrived.
    await service.patchItem(b, { checked: false })

    const removed = await service.clear({ ids: [a, b] })
    expect(removed).toBe(1)
    expect(service.state().items.map(item => item.id).sort()).toEqual([b, c].sort())
  })
})

describe('order (RF-15)', () => {
  const names = () => service.state().items.filter(i => !i.checked).sort((a, b) => a.position - b.position).map(i => i.name)

  it('appends new items at the end', async () => {
    await service.putItem(ulid(), { listId: L(), name: 'A' })
    await service.putItem(ulid(), { listId: L(), name: 'B' })
    expect(service.state().items.map(i => i.position)).toEqual([1, 2])
  })

  it('reorders, keeping unlisted items after the given ones, and can be replayed', async () => {
    const [a, b, c] = [ulid(), ulid(), ulid()]
    await service.putItem(a, { listId: L(), name: 'A' })
    await service.putItem(b, { listId: L(), name: 'B' })
    await service.reorder({ listId: L(), ids: [b, a] })
    // Added on another device before the reorder arrived.
    await service.putItem(c, { listId: L(), name: 'C' })
    await service.reorder({ listId: L(), ids: [b, a] })
    await service.reorder({ listId: L(), ids: [b, a] })
    expect(names()).toEqual(['B', 'A', 'C'])
  })

  it('sends an item back from the cart to the end', async () => {
    const [a, b] = [ulid(), ulid()]
    await service.putItem(a, { listId: L(), name: 'A' })
    await service.putItem(b, { listId: L(), name: 'B' })
    await service.patchItem(a, { checked: true })
    await service.patchItem(a, { checked: false })
    expect(names()).toEqual(['B', 'A'])
  })

  it('puts an undone item back with the given position', async () => {
    const id = ulid()
    await service.putItem(ulid(), { listId: L(), name: 'A' })
    await service.putItem(ulid(), { listId: L(), name: 'C' })
    await service.putItem(id, { listId: L(), name: 'B', position: 1 })
    expect(service.state().items.find(i => i.id === id)!.position).toBe(1)
  })
})

describe('products', () => {
  it('remembers products and how often they are used (RF-20)', async () => {
    const id = ulid()
    await service.putItem(id, { listId: L(), name: 'Café', quantity: 2 })
    await service.patchItem(id, { checked: true })
    await service.clear({ ids: [id] })
    tick()
    const again = ulid()
    await service.putItem(again, { listId: L(), name: 'cafe' })

    const [product] = service.state().products
    expect(service.state().products).toHaveLength(1)
    expect(product).toMatchObject({ name: 'cafe', key: 'cafe', uses: 2 })
  })

  it('counts a use when an item goes back from the cart (RF-04)', async () => {
    const id = ulid()
    await service.putItem(id, { listId: L(), name: 'Yogures', quantity: 8 })
    await service.patchItem(id, { checked: true })
    await service.patchItem(id, { checked: false })
    expect(service.state().products[0]!.uses).toBe(2)
  })

  it('forgets a product (RF-21)', async () => {
    await service.putItem(ulid(), { listId: L(), name: 'Chorizo' })
    const [product] = service.state().products
    await service.deleteProduct(product!.id)
    await service.deleteProduct(product!.id)
    expect(service.state().products).toHaveLength(0)
  })

  it('keeps only the most recently used products', async () => {
    for (let i = 0; i <= MAX_PRODUCTS; i++) {
      tick()
      await service.putItem(ulid(), { listId: L(), name: `Producto ${i}` })
    }
    const products = service.state().products
    expect(products).toHaveLength(MAX_PRODUCTS)
    expect(products.some(p => p.name === 'Producto 0')).toBe(false)
  })
})

describe('productKey', () => {
  it('ignores case, accents and spacing', () => {
    expect(productKey('  Café   con LECHE ')).toBe('cafe con leche')
    expect(productKey('Piña')).toBe('pina')
  })
})
