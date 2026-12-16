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

const status = computed(() => {
  const unsent = list.unsent.value
  if (!list.online.value) {
    return unsent > 0 ? `Sin conexión · ${unsent} ${unsent === 1 ? 'cambio' : 'cambios'} por enviar` : 'Sin conexión'
  }
  return unsent > 0 ? 'Enviando…' : ''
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
      <h1 class="brand">
        ¡Apunta!
      </h1>
      <span
        v-if="list.pending.value.length"
        class="count"
        :aria-label="`${list.pending.value.length} por comprar`"
      >{{ list.pending.value.length }}</span>
      <p
        v-if="status"
        class="status"
        role="status"
      >
        {{ status }}
      </p>
    </header>

    <main class="main">
      <p
        v-if="!list.loaded.value"
        class="empty"
      >
        Cargando…
      </p>
      <template v-else>
        <VueDraggable
          v-if="list.pending.value.length"
          v-model="pending"
          tag="ul"
          class="items"
          aria-label="Por comprar"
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
          <header class="cart-header">
            <h2 id="cart-title">
              En el carro
              <span class="count count-muted">{{ list.checked.value.length }}</span>
            </h2>
            <button
              class="btn btn-ghost"
              @click="list.clearChecked()"
            >
              Vaciar
            </button>
          </header>
          <ul class="items">
            <ItemRow
              v-for="item in list.checked.value"
              :key="item.id"
              :item="item"
              :flash="item.id === flashId"
            />
          </ul>
        </section>
      </template>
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
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
  padding: calc(0.75rem + env(safe-area-inset-top)) calc(1rem + env(safe-area-inset-right)) 0.75rem calc(1rem + env(safe-area-inset-left));
  background: color-mix(in srgb, var(--bg) 88%, transparent);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}
.brand { font-size: 1.6rem; color: var(--accent); }
.status {
  flex-basis: 100%;
  margin: 0;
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
  padding: 0 calc(0.75rem + env(safe-area-inset-right)) var(--addbar-space) calc(0.75rem + env(safe-area-inset-left));
}
.cart { margin-top: 1.5rem; }
.cart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 0.25rem 0.5rem;
}
.cart-header h2 { font-size: 1rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.4rem; }
/* Dragging (RF-15): a faded gap where it will land, and the copy under the finger. */
.items :deep(.ghost) { opacity: 0.35; }
.items :deep(.chosen) { box-shadow: 0 0 0 3px var(--accent); }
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
