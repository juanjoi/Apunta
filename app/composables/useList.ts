import { productKey, type Changes, type Item, type List } from '#shared/schemas'
import { ulid } from '#shared/ulid'
import { applyOp, moveTo, request, sortItems, type ListState, type Op } from '~/utils/ops'

const POLL_MS = 15_000
const STATE_KEY = 'apunta:list'
const QUEUE_KEY = 'apunta:queue'

type Queued = { op: Op, at: string }

/** Last list the server sent; what the screen shows is this plus the queue. */
const server = ref<ListState>({ items: [], products: [] })
const queue = ref<Queued[]>([])
const loaded = ref(false)
const online = ref(true)
let revision: string | null = null
let started = false
let syncing = false
let again = false

const state = computed(() => queue.value.reduce((acc, { op, at }) => applyOp(acc, op, at), server.value))
const sorted = computed(() => sortItems(state.value.items))

/**
 * The shopping list, shared by the family (RF-01). Every change shows at once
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
      server.value = saved
      loaded.value = true
    }
    queue.value = readStorage<Queued[]>(QUEUE_KEY) ?? []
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
        const list = await api<List>('/api/list')
        revision = list.revision
        // Something queued while loading would be undone by an older snapshot.
        if (queue.value.length > 0) {
          again = true
          continue
        }
        server.value = { items: list.items, products: list.products }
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
   * Adds a product. If it is already pending, it is not repeated (RF-03); if
   * it is in the cart, it goes back to the list (RF-04).
   */
  function add(name: string, quantity = ''): { id: string, result: 'added' | 'exists' | 'readded' } {
    const key = productKey(name)
    const existing = state.value.items.find(item => productKey(item.name) === key)
    if (existing && !existing.checked) {
      if (quantity && quantity !== existing.quantity) enqueue({ kind: 'patch', id: existing.id, body: { quantity } })
      return { id: existing.id, result: 'exists' }
    }
    if (existing) {
      enqueue({ kind: 'patch', id: existing.id, body: quantity ? { checked: false, quantity } : { checked: false } })
      return { id: existing.id, result: 'readded' }
    }
    const id = ulid()
    enqueue({ kind: 'put', id, body: { name: name.trim(), quantity: quantity.trim(), checked: false } })
    return { id, result: 'added' }
  }

  function toggle(id: string) {
    const item = find(id)
    if (item) enqueue({ kind: 'patch', id, body: { checked: !item.checked } })
  }

  function update(id: string, changes: { name: string, quantity: string }) {
    enqueue({ kind: 'patch', id, body: { name: changes.name.trim(), quantity: changes.quantity.trim() } })
  }

  /** Puts items back as they were, in the same place, for Undo (RF-14). */
  function restore(items: Item[]) {
    for (const { id, name, quantity, checked, position } of items) {
      enqueue({ kind: 'put', id, body: { name, quantity, checked, position } })
    }
  }

  /** Moves a pending item to another place in the list (RF-15). */
  function move(id: string, index: number) {
    const ids = moveTo(sorted.value.pending, id, index)
    if (ids.join() === sorted.value.pending.map(item => item.id).join()) return
    enqueue({ kind: 'order', ids })
  }

  function remove(id: string) {
    const item = find(id)
    if (!item) return
    enqueue({ kind: 'delete', id })
    toasts.show(`Quitado: ${item.name}`, { label: 'Deshacer', run: () => restore([item]) })
  }

  /** Empties the cart (RF-13). */
  function clearChecked() {
    const items = sorted.value.checked
    if (items.length === 0) return
    enqueue({ kind: 'clear', ids: items.map(item => item.id) })
    const what = items.length === 1 ? '1 producto' : `${items.length} productos`
    toasts.show(`Carro vaciado: ${what}`, { label: 'Deshacer', run: () => restore(items) })
  }

  function forget(productId: string) {
    enqueue({ kind: 'forget', productId })
  }

  return {
    state,
    pending: computed(() => sorted.value.pending),
    checked: computed(() => sorted.value.checked),
    products: computed(() => state.value.products),
    loaded: readonly(loaded),
    online: readonly(online),
    unsent: computed(() => queue.value.length),
    start,
    add,
    toggle,
    update,
    move,
    remove,
    clearChecked,
    forget,
  }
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
