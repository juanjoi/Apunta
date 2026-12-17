<script setup lang="ts">
import type { Item } from '#shared/schemas'
import { VueDraggable, type SortableEvent } from 'vue-draggable-plus'

const list = useList()
const toasts = useToasts()
const flashId = ref<string | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | undefined

onMounted(() => list.start())

// Local copy for the drag library; the list stays the source of truth.
const pending = ref<Item[]>([])
watch(list.pending, (items) => {
  pending.value = [...items]
}, { immediate: true })

function onDrop(event: SortableEvent) {
  const id = (event.item as HTMLElement).dataset.id
  if (id && event.newIndex !== undefined) list.move(id, event.newIndex)
}

/** Offline notice: it stays, so it is worth the room it takes. */
const offline = computed(() => {
  if (list.online.value) return ''
  const unsent = list.unsent.value
  return unsent > 0 ? `Sin conexión · ${unsent} ${unsent === 1 ? 'cambio' : 'cambios'} por enviar` : 'Sin conexión'
})

/**
 * Switching lists slides the content: forwards if the new one is further
 * right in the bar, backwards if it is to the left.
 */
const slide = ref<'slide-next' | 'slide-prev'>('slide-next')
watch(() => list.current.value?.id, (now, before) => {
  const ids = list.lists.value.map(entry => entry.id)
  const from = before ? ids.indexOf(before) : -1
  slide.value = from !== -1 && ids.indexOf(now ?? '') < from ? 'slide-prev' : 'slide-next'
})

/** Brings the product into view and makes it blink, so it is clear where it went. */
async function onAdded({ id, result }: { id: string, result: 'added' | 'exists' | 'readded' }) {
  if (result === 'exists') toasts.show('Ya estaba en la lista')
  if (result === 'readded') toasts.show('Vuelve a la lista')
  flashId.value = id
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flashId.value = null), 1200)
  await nextTick()
  document.getElementById(`item-${id}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
</script>

<template>
  <div class="app">
    <NuxtPwaManifest />
    <header class="top">
      <TopBar />
      <p
        v-if="offline"
        class="status"
        role="status"
      >
        {{ offline }}
      </p>
    </header>

    <main class="main">
      <p
        v-if="!list.loaded.value"
        class="empty"
      >
        Cargando…
      </p>
      <!-- Both pages share one grid cell, so the old one leaves while the new one comes in. -->
      <div
        v-else
        class="pages"
      >
        <Transition :name="slide">
          <div
            :key="list.current.value?.id"
            class="page"
          >
            <!-- Each part starts with a row like the others, with its name and count. -->
            <h2
              id="pending-title"
              class="section-row"
            >
              <span class="section-name">Por coger</span>
              <span
                v-if="list.pending.value.length"
                class="section-count"
              >{{ list.pending.value.length }}</span>
            </h2>
            <VueDraggable
              v-if="list.pending.value.length"
              v-model="pending"
              tag="ul"
              class="items"
              aria-labelledby="pending-title"
              handle=".grip"
              :animation="150"
              :force-fallback="true"
              :fallback-tolerance="4"
              :scroll-sensitivity="80"
              ghost-class="ghost"
              chosen-class="chosen"
              drag-class="drag"
              @update="onDrop"
            >
              <ItemRow
                v-for="item in pending"
                :key="item.id"
                :item="item"
                :flash="item.id === flashId"
              />
            </VueDraggable>
            <div
              v-else
              class="empty"
            >
              <p class="empty-title">
                Nada que comprar
              </p>
              <p>Apunta abajo lo que falte en casa.</p>
            </div>

            <section
              v-if="list.checked.value.length"
              class="cart"
              aria-labelledby="cart-title"
            >
              <div class="section-row in-cart">
                <h2
                  id="cart-title"
                  class="section-title"
                >
                  <span class="section-name">En el carro</span>
                  <span class="section-count">{{ list.checked.value.length }}</span>
                </h2>
                <button
                  type="button"
                  class="section-action"
                  @click="list.clearChecked()"
                >
                  Vaciar
                </button>
              </div>
              <ul class="items">
                <ItemRow
                  v-for="item in list.checked.value"
                  :key="item.id"
                  :item="item"
                  :flash="item.id === flashId"
                />
              </ul>
            </section>
          </div>
        </Transition>
      </div>
    </main>

    <AddBar @added="onAdded" />
    <ToastHost />
  </div>
</template>

<style scoped>
.top {
  position: sticky;
  top: 0;
  z-index: 10;
  padding-top: env(safe-area-inset-top);
  background: var(--surface);
}
.status {
  margin: 0.5rem calc(0.75rem + env(safe-area-inset-right)) 0 calc(0.75rem + env(safe-area-inset-left));
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  background: var(--warn-bg);
  color: var(--warn-fg);
  font-size: 0.85rem;
  font-weight: 700;
  text-align: center;
}
.main {
  max-width: 36rem;
  margin: 0 auto;
  padding: 0 env(safe-area-inset-right) var(--addbar-space) env(safe-area-inset-left);
  overflow-x: clip;
}

/*
 * Switching lists, like turning a page: to a list further right, everything
 * goes off to the left and the new one comes in from the right; to one on
 * the left, the other way round.
 */
.pages { display: grid; }
.page { grid-area: 1 / 1; min-width: 0; }
.slide-next-enter-active,
.slide-prev-enter-active,
.slide-next-leave-active,
.slide-prev-leave-active { transition: transform 0.5s cubic-bezier(0.45, 0, 0.15, 1); }
.slide-next-leave-active,
.slide-prev-leave-active { pointer-events: none; }
.slide-next-enter-from,
.slide-prev-leave-to { transform: translateX(calc(100% + 1.5rem)); }
.slide-next-leave-to,
.slide-prev-enter-from { transform: translateX(calc(-100% - 1.5rem)); }
/*
 * The row that opens each part: as tall as a product row, in another colour,
 * with the name in small capitals and the count in a circle.
 */
.section-row {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 3.5rem;
  margin: 0;
  padding: 0 0 0 2.25rem;
  border-bottom: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--text-muted);
  font-size: 0.8rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}
.section-title { flex: 1; display: flex; align-items: center; gap: 0.5rem; margin: 0; font: inherit; }
.section-count {
  display: grid;
  place-items: center;
  min-width: 1.4rem;
  height: 1.4rem;
  padding: 0 0.3rem;
  border-radius: 999px;
  background: var(--accent);
  color: var(--accent-text);
  font-size: 0.75rem;
  letter-spacing: 0;
}
.in-cart .section-count { background: var(--border-strong); color: var(--surface); }
/* Vaciar is a cell on the right, where the quantity is in the rows below. */
.section-action {
  align-self: stretch;
  /* As wide as the quantity cell: two 2.1rem buttons and the 1.1rem number. */
  flex: none;
  width: calc(5.3rem + 1px);
  padding: 0;
  border: 0;
  border-left: 1px solid var(--border);
  background: none;
  color: var(--danger);
  font: inherit;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  cursor: pointer;
}
.section-action:active { background: color-mix(in srgb, var(--danger) 12%, transparent); }
/* Dragging (RF-15): a faded gap where it will land, and the copy under the finger. */
.items :deep(.ghost) { opacity: 0.35; }
.items :deep(.chosen) { box-shadow: inset 0 0 0 2px var(--accent); }
/*
 * The copy that follows the pointer is moved with an inline transform on every
 * move: nothing else may transform, transition or animate it.
 */
.items :deep(.drag),
.items :deep(.sortable-fallback) {
  transition: none !important;
  animation: none !important;
  opacity: 1 !important;
  box-shadow: 0 10px 24px rgb(0 0 0 / 0.22), 0 0 0 2px var(--accent);
}
.empty-title { font-size: 1.25rem; font-weight: 800; color: var(--text); margin-bottom: 0.25rem; }
</style>
