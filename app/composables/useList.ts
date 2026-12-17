import { productKey, type Changes, type Item, type State } from '#shared/schemas'
import { resolveDefault } from '#shared/order'
import { ulid } from '#shared/ulid'
import { applyOp, moveTo, request, sortItems, type ListState, type Op } from '~/utils/ops'

const POLL_MS = 15_000
// v3: several lists. Copies saved by previous versions are ignored.
const STATE_KEY = 'apunta:v3:state'
const QUEUE_KEY = 'apunta:v3:queue'
/** Where an earlier version kept the last list opened; the address does it now. */
const OLD_CURRENT_KEY = 'apunta:current-list'
/** Query parameter with the open list (RF-44). */
const LIST_PARAM = 'lista'

type Queued = { op: Op, at: string }

/** Last list the server sent; what the screen shows is this plus the queue. */
const server = ref<ListState>({ lists: [], defaultListId: null, items: [], products: [] })
/** The list named in the address, if any. */
const chosen = ref<string | null>(null)
const queue = ref<Queued[]>([])
const loaded = ref(false)
const online = ref(true)
let revision: string | null = null
let started = false
let syncing = false
let again = false

const state = computed(() => queue.value.reduce((acc, { op, at }) => applyOp(acc, op, at), server.value))
const lists = computed(() => [...state.value.lists].sort((a, b) => a.position - b.position))
const defaultListId = computed(() => resolveDefault(lists.value, state.value.defaultListId))
/** The open list: the one in the address, or the default one if none or gone (RF-44). */
const current = computed(() => lists.value.find(list => list.id === chosen.value)
  ?? lists.value.find(list => list.id === defaultListId.value)
  ?? null)
const items = computed(() => state.value.items.filter(item => item.listId === current.value?.id))
const products = computed(() => state.value.products.filter(product => product.listId === current.value?.id))
const sorted = computed(() => sortItems(items.value))
/** Items still to buy in each list, for the selector. */
const pendingByList = computed(() => {
  const counts = new Map<string, number>()
  for (const item of state.value.items) {
    if (!item.checked) counts.set(item.listId, (counts.get(item.listId) ?? 0) + 1)
  }
  return counts
})

/**
 * The shopping lists, shared by the family (RF-01, RF-40). Every change shows at once
 * and goes to a queue saved on the device, which is sent in order whenever
 * there is connection (RF-30). Changes from other devices arrive by polling
 * (RF-31).
 */
export function useList() {
  const toasts = useToasts()

  function start() {
    if (started) return
    started = true
    const saved = readStorage<ListState>(STATE_KEY)
    if (saved) {
      server.value = { ...saved, defaultListId: saved.defaultListId ?? null }
      loaded.value = true
    }
    queue.value = readStorage<Queued[]>(QUEUE_KEY) ?? []
    chosen.value = listInUrl()
    localStorage.removeItem(OLD_CURRENT_KEY)
    window.addEventListener('popstate', () => {
      chosen.value = listInUrl()
    })
    online.value = navigator.onLine

    window.addEventListener('online', () => void sync())
    window.addEventListener('offline', () => {
      online.value = false
    })
    window.addEventListener('focus', () => void check())
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void check()
    })
    setInterval(() => {
      if (document.visibilityState === 'visible') void check()
    }, POLL_MS)
    void sync()
  }

  function enqueue(op: Op) {
    queue.value = [...queue.value, { op, at: new Date().toISOString() }]
    writeStorage(QUEUE_KEY, queue.value)
    void sync()
  }

  /** Sends the queue in order and then reloads the list from the server. */
  async function sync() {
    if (syncing) {
      again = true
      return
    }
    syncing = true
    try {
      do {
        again = false
        if (!(await flush())) return
        const fresh = await api<State>('/api/state')
        revision = fresh.revision
        // Something queued while loading would be undone by an older snapshot.
        if (queue.value.length > 0) {
          again = true
          continue
        }
        server.value = { lists: fresh.lists, defaultListId: fresh.defaultListId, items: fresh.items, products: fresh.products }
        forgetMissingList()
        writeStorage(STATE_KEY, server.value)
        loaded.value = true
        online.value = true
      } while (again)
    }
    catch (error) {
      if (error instanceof ApiError && error.status === 0) online.value = false
      else toasts.show(errorMessage(error))
    }
    finally {
      syncing = false
    }
  }

  /** Sends pending operations; false if the connection is gone. */
  async function flush(): Promise<boolean> {
    while (queue.value.length > 0) {
      const { op } = queue.value[0]!
      const { path, method, body } = request(op)
      try {
        await api(path, { method, body })
      }
      catch (error) {
        if (!(error instanceof ApiError)) throw error
        if (error.status === 0 || error.status >= 500) {
          online.value = error.status !== 0
          return false
        }
        // The item no longer exists (someone deleted it) or the change is not
        // valid: it is dropped, and the list reloads to show the truth.
        if (error.status !== 404) toasts.show(errorMessage(error))
      }
      queue.value = queue.value.slice(1)
      writeStorage(QUEUE_KEY, queue.value)
    }
    online.value = true
    return true
  }

  async function check() {
    if (queue.value.length > 0) return sync()
    try {
      const query = revision ? `?since=${encodeURIComponent(revision)}` : ''
      const changes = await api<Changes>(`/api/changes${query}`)
      online.value = true
      if (changes.changed || !loaded.value) await sync()
    }
    catch (error) {
      if (error instanceof ApiError && error.status === 0) online.value = false
    }
  }

  function find(id: string) {
    return state.value.items.find(item => item.id === id)
  }

  /**
   * Adds a product. If it is already pending, it is not repeated, but a
   * quantity other than 1 replaces its own (RF-03); if it is in the cart, it
   * goes back to the list with the new quantity (RF-04).
   */
  function add(name: string, quantity = 1): { id: string, result: 'added' | 'exists' | 'readded' } {
    const key = productKey(name)
    const listId = current.value?.id
    if (!listId) return { id: '', result: 'exists' }
    const existing = items.value.find(item => productKey(item.name) === key)
    if (existing && !existing.checked) {
      if (quantity !== 1 && quantity !== existing.quantity) enqueue({ kind: 'patch', id: existing.id, body: { quantity } })
      return { id: existing.id, result: 'exists' }
    }
    if (existing) {
      enqueue({ kind: 'patch', id: existing.id, body: { checked: false, quantity } })
      return { id: existing.id, result: 'readded' }
    }
    const id = ulid()
    enqueue({ kind: 'put', id, body: { listId, name: name.trim(), quantity, checked: false } })
    return { id, result: 'added' }
  }

  function toggle(id: string) {
    const item = find(id)
    if (item) enqueue({ kind: 'patch', id, body: { checked: !item.checked } })
  }

  function rename(id: string, name: string) {
    enqueue({ kind: 'patch', id, body: { name: name.trim() } })
  }

  /** − and + on the item (RF-16). */
  function setQuantity(id: string, quantity: number) {
    const item = find(id)
    if (item && item.quantity !== quantity) enqueue({ kind: 'patch', id, body: { quantity } })
  }

  /** Puts items back as they were, in the same place, for Undo (RF-14). */
  function restore(toRestore: Item[]) {
    for (const { id, listId, name, quantity, checked, position } of toRestore) {
      enqueue({ kind: 'put', id, body: { listId, name, quantity, checked, position } })
    }
  }

  /** Moves a pending item to another place in the list (RF-15). */
  function move(id: string, index: number) {
    const ids = moveTo(sorted.value.pending, id, index)
    if (!current.value || ids.join() === sorted.value.pending.map(item => item.id).join()) return
    enqueue({ kind: 'order', listId: current.value.id, ids })
  }

  function remove(id: string) {
    const item = find(id)
    if (!item) return
    enqueue({ kind: 'delete', id })
    toasts.show(`Quitado: ${item.name}`, { label: 'Deshacer', run: () => restore([item]) })
  }

  /** Empties the cart (RF-13). */
  function clearChecked() {
    const inCart = sorted.value.checked
    if (inCart.length === 0) return
    enqueue({ kind: 'clear', ids: inCart.map(item => item.id) })
    const what = inCart.length === 1 ? '1 producto' : `${inCart.length} productos`
    toasts.show(`Carro vaciado: ${what}`, { label: 'Deshacer', run: () => restore(inCart) })
  }

  function forget(productId: string) {
    enqueue({ kind: 'forget', productId })
  }

  // Lists

  /**
   * Opens another list and puts it in the address, so Back returns to the
   * previous one and the link opens this one (RF-44).
   */
  function open(listId: string) {
    if (chosen.value === listId && listInUrl() === listId) return
    chosen.value = listId
    const url = new URL(location.href)
    url.searchParams.set(LIST_PARAM, listId)
    history.pushState(history.state, '', url)
  }

  /** The address names a list that no longer exists: it is dropped, and the default one shows. */
  function forgetMissingList() {
    if (!chosen.value || lists.value.some(list => list.id === chosen.value)) return
    chosen.value = null
    const url = new URL(location.href)
    url.searchParams.delete(LIST_PARAM)
    history.replaceState(history.state, '', url)
  }

  /** Marks the list opened when the address names none (RF-44). */
  function setDefault(listId: string) {
    if (listId !== defaultListId.value) enqueue({ kind: 'defaultList', listId })
  }

  /** Creates a list and opens it (RF-41). */
  function createList(name: string) {
    const id = ulid()
    enqueue({ kind: 'putList', id, name: name.trim() })
    open(id)
  }

  function renameList(id: string, name: string) {
    enqueue({ kind: 'putList', id, name: name.trim() })
  }

  /** Deletes a list with its items (RF-43); never the last one. */
  function deleteList(id: string) {
    if (lists.value.length <= 1) return
    enqueue({ kind: 'deleteList', id })
    // If it was open, the default one shows in its place.
    forgetMissingList()
  }

  return {
    lists,
    current,
    defaultListId,
    pendingByList,
    items,
    products,
    pending: computed(() => sorted.value.pending),
    checked: computed(() => sorted.value.checked),
    loaded: readonly(loaded),
    online: readonly(online),
    unsent: computed(() => queue.value.length),
    start,
    add,
    toggle,
    rename,
    setQuantity,
    move,
    remove,
    clearChecked,
    forget,
    open,
    createList,
    renameList,
    deleteList,
    setDefault,
  }
}

function listInUrl(): string | null {
  return new URLSearchParams(location.search).get(LIST_PARAM)
}

function readStorage<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) as T : null
  }
  catch {
    return null
  }
}

function writeStorage(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  }
  catch {
    // Without storage the app still works; it just forgets on reload.
  }
}
