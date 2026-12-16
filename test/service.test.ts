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

beforeEach(() => {
  clock = new Date('2026-12-15T10:00:00Z')
  service = new Service(new MemoryStore(), () => clock)
})

describe('items', () => {
  it('creates an item with the id chosen by the client', async () => {
    const id = ulid()
    const { item, created } = await service.putItem(id, { name: ' Leche ', quantity: '2 L' })
    expect(created).toBe(true)
    expect(item).toMatchObject({ id, name: 'Leche', quantity: '2 L', checked: false, checkedAt: null })
    expect(service.list().items).toHaveLength(1)
  })

  it('replays the same put without duplicating (RF-30)', async () => {
    const id = ulid()
    await service.putItem(id, { name: 'Pan' })
    const again = await service.putItem(id, { name: 'Pan' })
    expect(again.created).toBe(false)
    expect(service.list().items).toHaveLength(1)
    expect(service.list().products[0]!.uses).toBe(1)
  })

  it('checks and unchecks, keeping when it was checked', async () => {
    const id = ulid()
    await service.putItem(id, { name: 'Huevos' })
    tick()
    const checked = await service.patchItem(id, { checked: true })
    expect(checked.checkedAt).toBe(clock.toISOString())

    tick()
    const same = await service.patchItem(id, { checked: true })
    expect(same.checkedAt).toBe(checked.checkedAt)

    const unchecked = await service.patchItem(id, { checked: false })
    expect(unchecked).toMatchObject({ checked: false, checkedAt: null })
  })

  it('edits name and quantity', async () => {
    const id = ulid()
    await service.putItem(id, { name: 'Tomate' })
    const item = await service.patchItem(id, { name: 'Tomates', quantity: '1 kg' })
    expect(item).toMatchObject({ name: 'Tomates', quantity: '1 kg' })
  })

  it('fails to patch an item that does not exist', async () => {
    await expect(service.patchItem(ulid(), { checked: true })).rejects.toBeInstanceOf(AppError)
  })

  it('deletes idempotently', async () => {
    const id = ulid()
    await service.putItem(id, { name: 'Sal' })
    await service.deleteItem(id)
    await service.deleteItem(id)
    expect(service.list().items).toHaveLength(0)
  })

  it('clears only the given items that are still checked (RF-13)', async () => {
    const [a, b, c] = [ulid(), ulid(), ulid()]
    await service.putItem(a, { name: 'Arroz', checked: true })
    await service.putItem(b, { name: 'Aceite', checked: true })
    await service.putItem(c, { name: 'Azúcar', checked: true })
    // Someone else unchecked b before the clear arrived.
    await service.patchItem(b, { checked: false })

    const removed = await service.clear({ ids: [a, b] })
    expect(removed).toBe(1)
    expect(service.list().items.map(item => item.id).sort()).toEqual([b, c].sort())
  })
})

describe('order (RF-15)', () => {
  const names = () => service.list().items.filter(i => !i.checked).sort((a, b) => a.position - b.position).map(i => i.name)

  it('appends new items at the end', async () => {
    await service.putItem(ulid(), { name: 'A' })
    await service.putItem(ulid(), { name: 'B' })
    expect(service.list().items.map(i => i.position)).toEqual([1, 2])
  })

  it('reorders, keeping unlisted items after the given ones, and can be replayed', async () => {
    const [a, b, c] = [ulid(), ulid(), ulid()]
    await service.putItem(a, { name: 'A' })
    await service.putItem(b, { name: 'B' })
    await service.reorder({ ids: [b, a] })
    // Added on another device before the reorder arrived.
    await service.putItem(c, { name: 'C' })
    await service.reorder({ ids: [b, a] })
    await service.reorder({ ids: [b, a] })
    expect(names()).toEqual(['B', 'A', 'C'])
  })

  it('sends an item back from the cart to the end', async () => {
    const [a, b] = [ulid(), ulid()]
    await service.putItem(a, { name: 'A' })
    await service.putItem(b, { name: 'B' })
    await service.patchItem(a, { checked: true })
    await service.patchItem(a, { checked: false })
    expect(names()).toEqual(['B', 'A'])
  })

  it('puts an undone item back with the given position', async () => {
    const id = ulid()
    await service.putItem(ulid(), { name: 'A' })
    await service.putItem(ulid(), { name: 'C' })
    await service.putItem(id, { name: 'B', position: 1 })
    expect(service.list().items.find(i => i.id === id)!.position).toBe(1)
  })
})

describe('products', () => {
  it('remembers products with their last quantity and uses (RF-20)', async () => {
    const id = ulid()
    await service.putItem(id, { name: 'Café', quantity: '1 paquete' })
    await service.patchItem(id, { checked: true })
    await service.clear({ ids: [id] })
    tick()
    const again = ulid()
    await service.putItem(again, { name: 'cafe' })

    const [product] = service.list().products
    expect(service.list().products).toHaveLength(1)
    expect(product).toMatchObject({ name: 'cafe', key: 'cafe', lastQuantity: '1 paquete', uses: 2 })
  })

  it('counts a use when an item goes back from the cart (RF-04)', async () => {
    const id = ulid()
    await service.putItem(id, { name: 'Yogures', quantity: '8' })
    await service.patchItem(id, { checked: true })
    await service.patchItem(id, { checked: false })
    expect(service.list().products[0]!.uses).toBe(2)
  })

  it('forgets a product (RF-21)', async () => {
    await service.putItem(ulid(), { name: 'Chorizo' })
    const [product] = service.list().products
    await service.deleteProduct(product!.id)
    await service.deleteProduct(product!.id)
    expect(service.list().products).toHaveLength(0)
  })

  it('keeps only the most recently used products', async () => {
    for (let i = 0; i <= MAX_PRODUCTS; i++) {
      tick()
      await service.putItem(ulid(), { name: `Producto ${i}` })
    }
    const products = service.list().products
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
