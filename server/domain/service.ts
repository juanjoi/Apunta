import {
  productKey,
  type Clear,
  type Data,
  type DefaultList,
  type Item,
  type Order,
  type PatchItem,
  type Product,
  type PutItem,
  type PutList,
  type ShoppingList,
  defaultListSchema,
  patchItemSchema,
  putItemSchema,
  putListSchema,
} from '#shared/schemas'
import { applyOrder, endListPosition, endPosition, resolveDefault } from '#shared/order'
import { ulid } from '#shared/ulid'
import type { Store } from '../storage/types'
import { conflict, notFound } from './errors'

/** Products remembered for suggestions in each list; the least recently used go first. */
export const MAX_PRODUCTS = 500

/**
 * Business rules of the shopping lists, without HTTP. Writes are idempotent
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

  state(): { lists: ShoppingList[], defaultListId: string, items: Item[], products: Product[] } {
    return this.store.read(data => structuredClone({
      lists: [...data.lists].sort((a, b) => a.position - b.position),
      defaultListId: resolveDefault(data.lists, data.defaultListId)!,
      items: data.items,
      products: data.products,
    }))
  }

  // Lists

  /** Creates the list with the id the client chose, or renames it (RF-41, RF-42). */
  async putList(id: string, input: PutList): Promise<{ list: ShoppingList, created: boolean }> {
    const { name } = putListSchema.parse(input)
    return this.store.write((data) => {
      const existing = data.lists.find(list => list.id === id)
      if (existing) {
        existing.name = name
        return { list: structuredClone(existing), created: false }
      }
      const list = { id, name, position: endListPosition(data.lists), createdAt: this.now().toISOString() }
      data.lists.push(list)
      return { list: structuredClone(list), created: true }
    })
  }

  /** Marks the list opened when the address names none (RF-44). */
  async setDefaultList(input: DefaultList): Promise<void> {
    const { listId } = defaultListSchema.parse(input)
    return this.store.write((data) => {
      if (!data.lists.some(list => list.id === listId)) throw notFound('list_not_found', 'List')
      data.defaultListId = listId
    })
  }

  /**
   * Deletes a list with its items and suggestions (RF-43). There is always at
   * least one list left. Deleting one that no longer exists is not an error.
   */
  deleteList(id: string): Promise<void> {
    return this.store.write((data) => {
      if (!data.lists.some(list => list.id === id)) return
      if (data.lists.length === 1) throw conflict('last_list', 'The last list cannot be deleted')
      data.lists = data.lists.filter(list => list.id !== id)
      data.items = data.items.filter(item => item.listId !== id)
      data.products = data.products.filter(product => product.listId !== id)
    })
  }

  // Items

  /** Creates the item with the id the client chose, or replaces it whole. */
  async putItem(id: string, input: PutItem): Promise<{ item: Item, created: boolean }> {
    const { listId, name, quantity, checked, position } = putItemSchema.parse(input)
    return this.store.write((data) => {
      const at = this.now().toISOString()
      const existing = data.items.find(item => item.id === id)
      if (!existing) {
        if (!data.lists.some(list => list.id === listId)) throw notFound('list_not_found', 'List')
        const item: Item = {
          id,
          listId,
          name,
          quantity,
          checked,
          position: position ?? endPosition(data.items, listId),
          createdAt: at,
          updatedAt: at,
          checkedAt: checked ? at : null,
        }
        data.items.push(item)
        this.remember(data, listId, name, at, true)
        return { item: structuredClone(item), created: true }
      }
      const item = this.apply(data, existing, { name, quantity, checked }, at)
      if (position !== undefined) existing.position = item.position = position
      return { item, created: false }
    })
  }

  async patchItem(id: string, input: PatchItem): Promise<Item> {
    const patch = patchItemSchema.parse(input)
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
   * Puts the pending items of a list in the given order (RF-15). Pending items
   * missing from it, such as one added meanwhile on another device, keep their
   * relative order after the given ones.
   */
  reorder({ listId, ids }: Order): Promise<void> {
    return this.store.write((data) => {
      applyOrder(data.items, listId, ids)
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
      if (!patch.checked) item.position = endPosition(data.items, item.listId)
      item.checked = patch.checked
      item.checkedAt = patch.checked ? at : null
    }
    item.updatedAt = at
    // Unchecking means it has to be bought again: one more use (RF-04).
    if (reAdded || patch.name !== undefined) {
      this.remember(data, item.listId, item.name, at, reAdded)
    }
    return structuredClone(item)
  }

  /** Keeps the product for suggestions in its list, with its latest name (RF-20). */
  private remember(data: Data, listId: string, name: string, at: string, used: boolean) {
    const key = productKey(name)
    const product = data.products.find(p => p.listId === listId && p.key === key)
    if (product) {
      product.name = name
      if (used) {
        product.uses++
        product.lastUsedAt = at
      }
      return
    }
    data.products.push({ id: ulid(), listId, name, key, uses: used ? 1 : 0, lastUsedAt: at })
    const inList = data.products.filter(p => p.listId === listId)
    if (inList.length > MAX_PRODUCTS) {
      const oldest = inList.sort((a, b) => a.lastUsedAt.localeCompare(b.lastUsedAt))[0]!
      data.products = data.products.filter(p => p !== oldest)
    }
  }
}
