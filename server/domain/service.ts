import {
  productKey,
  type Clear,
  type Data,
  type Item,
  type Order,
  type PatchItem,
  type Product,
  type PutItem,
  putItemSchema,
} from '#shared/schemas'
import { applyOrder, endPosition } from '#shared/order'
import type { Store } from '../storage/types'
import { notFound } from './errors'
import { ulid } from '#shared/ulid'

/** Products remembered for suggestions; the least recently used go first. */
export const MAX_PRODUCTS = 500

/**
 * Business rules of the shopping list, without HTTP. Writes are idempotent
 * where possible, so the app can replay its offline queue safely (RF-30).
 */
export class Service {
  constructor(
    private readonly store: Store,
    private readonly now: () => Date = () => new Date(),
  ) {}

  get revision() {
    return this.store.revision
  }

  list(): { items: Item[], products: Product[] } {
    return this.store.read(data => structuredClone({ items: data.items, products: data.products }))
  }

  /** Creates the item with the id the client chose, or replaces it whole. */
  putItem(id: string, input: PutItem): Promise<{ item: Item, created: boolean }> {
    const { name, quantity, checked, position } = putItemSchema.parse(input)
    return this.store.write((data) => {
      const at = this.now().toISOString()
      const existing = data.items.find(item => item.id === id)
      if (!existing) {
        const item: Item = {
          id,
          name,
          quantity,
          checked,
          position: position ?? endPosition(data),
          createdAt: at,
          updatedAt: at,
          checkedAt: checked ? at : null,
        }
        data.items.push(item)
        this.remember(data, name, quantity, at, true)
        return { item: structuredClone(item), created: true }
      }
      const item = this.apply(data, existing, { name, quantity, checked }, at)
      if (position !== undefined) existing.position = item.position = position
      return { item, created: false }
    })
  }

  patchItem(id: string, patch: PatchItem): Promise<Item> {
    return this.store.write((data) => {
      const existing = data.items.find(item => item.id === id)
      if (!existing) throw notFound('not_found', 'Item')
      return this.apply(data, existing, patch, this.now().toISOString())
    })
  }

  /** Deletes an item. Deleting one that no longer exists is not an error. */
  deleteItem(id: string): Promise<void> {
    return this.store.write((data) => {
      data.items = data.items.filter(item => item.id !== id)
    })
  }

  /**
   * Removes the given items if they are still checked (RF-13). The ids come
   * from the client, so an item someone unchecked meanwhile stays.
   */
  clear({ ids }: Clear): Promise<number> {
    const wanted = new Set(ids)
    return this.store.write((data) => {
      const before = data.items.length
      data.items = data.items.filter(item => !(item.checked && wanted.has(item.id)))
      return before - data.items.length
    })
  }

  /**
   * Puts the pending items in the given order (RF-15). Pending items missing
   * from the list, such as one added meanwhile on another device, keep their
   * relative order after the given ones.
   */
  reorder({ ids }: Order): Promise<void> {
    return this.store.write((data) => {
      applyOrder(data.items, ids)
    })
  }

  /** Forgets a suggestion (RF-21). Not an error if it is already gone. */
  deleteProduct(id: string): Promise<void> {
    return this.store.write((data) => {
      data.products = data.products.filter(product => product.id !== id)
    })
  }

  private apply(data: Data, item: Item, patch: PatchItem, at: string): Item {
    const reAdded = patch.checked === false && item.checked
    if (patch.name !== undefined) item.name = patch.name
    if (patch.quantity !== undefined) item.quantity = patch.quantity
    if (patch.checked !== undefined && patch.checked !== item.checked) {
      // Back from the cart, it goes to the end of the list.
      if (!patch.checked) item.position = endPosition(data)
      item.checked = patch.checked
      item.checkedAt = patch.checked ? at : null
    }
    item.updatedAt = at
    // Unchecking means it has to be bought again: one more use (RF-04).
    if (reAdded || patch.name !== undefined || patch.quantity !== undefined) {
      this.remember(data, item.name, item.quantity, at, reAdded)
    }
    return structuredClone(item)
  }

  /** Keeps the product for suggestions with its latest name and quantity (RF-20). */
  private remember(data: Data, name: string, quantity: string, at: string, used: boolean) {
    const key = productKey(name)
    const product = data.products.find(p => p.key === key)
    if (product) {
      product.name = name
      if (quantity) product.lastQuantity = quantity
      if (used) {
        product.uses++
        product.lastUsedAt = at
      }
      return
    }
    data.products.push({ id: ulid(), name, key, lastQuantity: quantity, uses: used ? 1 : 0, lastUsedAt: at })
    if (data.products.length > MAX_PRODUCTS) {
      data.products.sort((a, b) => b.lastUsedAt.localeCompare(a.lastUsedAt))
      data.products.length = MAX_PRODUCTS
    }
  }
}
