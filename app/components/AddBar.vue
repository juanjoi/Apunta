<script setup lang="ts">
import { LIMITS, type Product } from '#shared/schemas'
import { suggest } from '~/utils/ops'

const emit = defineEmits<{ added: [{ id: string, result: 'added' | 'exists' | 'readded' }] }>()
const list = useList()

const name = ref('')
const quantity = ref('')

/** What was bought before, matching what is typed; the usual ones when empty (RF-20). */
const suggestions = computed(() => suggest(list.products.value, list.state.value.items, name.value))

function submit() {
  if (!name.value.trim()) return
  emit('added', list.add(name.value, quantity.value))
  name.value = ''
  quantity.value = ''
}

/** One tap adds it with the quantity used last time, unless one was typed. */
function pick(product: Product) {
  emit('added', list.add(product.name, quantity.value.trim() || product.lastQuantity))
  name.value = ''
  quantity.value = ''
}
</script>

<template>
  <div class="addbar">
    <ul
      v-if="suggestions.length"
      class="suggestions"
      aria-label="Sugerencias"
    >
      <li
        v-for="product in suggestions"
        :key="product.id"
        class="suggestion"
      >
        <!-- pointerdown.prevent keeps the keyboard open while picking. -->
        <button
          class="suggestion-add"
          @pointerdown.prevent
          @click="pick(product)"
        >
          <span aria-hidden="true">+</span>
          {{ product.name }}
          <small v-if="product.lastQuantity">{{ product.lastQuantity }}</small>
        </button>
        <button
          class="suggestion-forget"
          :aria-label="`No sugerir más ${product.name}`"
          @pointerdown.prevent
          @click="list.forget(product.id)"
        >
          ✕
        </button>
      </li>
    </ul>
    <form
      class="add-form"
      @submit.prevent="submit"
    >
      <input
        v-model="name"
        class="input add-name"
        aria-label="Producto"
        placeholder="¿Qué falta?"
        :maxlength="LIMITS.name"
        autocomplete="off"
        autocapitalize="sentences"
        enterkeyhint="enter"
      >
      <input
        v-model="quantity"
        class="input add-qty"
        aria-label="Cantidad"
        placeholder="Cant."
        :maxlength="LIMITS.quantity"
        autocomplete="off"
        enterkeyhint="enter"
      >
      <button
        type="submit"
        class="btn btn-primary btn-icon add-button"
        aria-label="Añadir"
        :disabled="!name.trim()"
        @pointerdown.prevent
      >
        <svg
          viewBox="0 0 24 24"
          width="26"
          height="26"
          aria-hidden="true"
        ><path
          d="M12 5v14M5 12h14"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
        /></svg>
      </button>
    </form>
  </div>
</template>

<style scoped>
.addbar {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 20;
  padding: 0.5rem calc(0.75rem + env(safe-area-inset-right)) calc(0.75rem + env(safe-area-inset-bottom)) calc(0.75rem + env(safe-area-inset-left));
  background: var(--glass);
  backdrop-filter: blur(14px) saturate(1.4);
  -webkit-backdrop-filter: blur(14px) saturate(1.4);
  border-top: 1px solid var(--border);
}
.suggestions,
.add-form { max-width: 36rem; margin: 0 auto; }
.suggestions {
  display: flex;
  gap: 0.4rem;
  list-style: none;
  padding: 0 0 0.5rem;
  overflow-x: auto;
  scrollbar-width: none;
}
.suggestion {
  flex: none;
  display: flex;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  overflow: hidden;
}
.suggestion button {
  min-height: 2.5rem;
  border: 0;
  background: none;
  cursor: pointer;
}
.suggestion-add { padding: 0 0.4rem 0 0.8rem; font-weight: 600; white-space: nowrap; }
.suggestion-add span { color: var(--accent); font-weight: 800; }
.suggestion-add small { color: var(--text-muted); font-weight: 600; margin-left: 0.2rem; }
.suggestion-forget { padding: 0 0.7rem 0 0.3rem; color: var(--text-muted); font-size: 0.75rem; }
.suggestion button:active { background: var(--surface-2); }
.add-form { display: flex; gap: 0.5rem; }
.add-name { flex: 1; min-width: 0; }
.add-qty { flex: 0 0 5.5rem; }
.add-form .input { min-height: 3.25rem; font-size: 1.05rem; }
.add-button { flex: none; width: 3.25rem; min-height: 3.25rem; border-radius: 50%; }
</style>
