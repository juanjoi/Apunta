import { describe, expect, it } from 'vitest'
import { migrate, toNumber } from '../server/storage/migrations'

describe('toNumber', () => {
  it('keeps the first number of the old free-text quantity', () => {
    expect(toNumber('2 barras')).toBe(2)
    expect(toNumber('1 kg')).toBe(1)
    expect(toNumber('6')).toBe(6)
  })

  it('uses 1 when there is no number, and keeps it between 1 and 99', () => {
    expect(toNumber('la grande')).toBe(1)
    expect(toNumber('')).toBe(1)
    expect(toNumber(undefined)).toBe(1)
    expect(toNumber('0')).toBe(1)
    expect(toNumber('500 g')).toBe(99)
  })
})

describe('migrate', () => {
  it('leaves current files alone', () => {
    expect(migrate({ schemaVersion: 3, lists: [], items: [], products: [] }).migrated).toBe(false)
  })

  it('keeps an existing position', () => {
    const { data } = migrate({ schemaVersion: 1, products: [], items: [{ position: 7, quantity: '3', createdAt: 'x' }] })
    expect(data).toMatchObject({ schemaVersion: 3, items: [{ position: 7, quantity: 3 }] })
  })

  it('puts everything of a version 2 file in a first list', () => {
    const { data, migrated } = migrate({ schemaVersion: 2, items: [{ id: 'i' }], products: [{ id: 'p' }] })
    expect(migrated).toBe(true)
    const { lists, items, products } = data as { lists: { id: string, name: string }[], items: { listId: string }[], products: { listId: string }[] }
    expect(lists).toHaveLength(1)
    expect(lists[0]!.name).toBe('Compra')
    expect(items[0]!.listId).toBe(lists[0]!.id)
    expect(products[0]!.listId).toBe(lists[0]!.id)
    expect((data as { defaultListId: string }).defaultListId).toBe(lists[0]!.id)
  })
})
