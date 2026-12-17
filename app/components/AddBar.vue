<script setup lang="ts">
import { LIMITS, type Product } from '#shared/schemas'
import { suggest } from '~/utils/ops'

const emit = defineEmits<{ added: [{ id: string, result: 'added' | 'exists' | 'readded' }] }>()
const list = useList()

const name = ref('')
const quantity = ref(1)

/** What was bought before, matching what is typed; the usual ones when empty (RF-20). */
const suggestions = computed(() => suggest(list.products.value, list.items.value, name.value))

function submit() {
  if (!name.value.trim()) return
  emit('added', list.add(name.value, quantity.value))
  reset()
}

/** One tap adds it, with the quantity chosen below (1 unless changed). */
function pick(product: Product) {
  emit('added', list.add(product.name, quantity.value))
  reset()
}

function reset() {
  name.value = ''
  quantity.value = 1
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
      <QuantityStepper
        v-model="quantity"
        class="add-qty"
        :label="name.trim() || 'lo que se añade'"
      />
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
/*
 * Square cells from edge to edge, like the top bar and the rows: a strip of
 * suggestions that scrolls sideways, and below it the name, the quantity and
 * the add button.
 */
.addbar {
  --row-height: 3.5rem;
  position: fixed;
  inset: auto 0 0 0;
  z-index: 20;
  padding: 0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  border-top: 1px solid var(--border);
  background: var(--surface);
}
.suggestions,
.add-form { max-width: 36rem; margin: 0 auto; }

.suggestions {
  display: flex;
  margin-top: 0;
  margin-bottom: 0;
  padding: 0;
  list-style: none;
  border-bottom: 1px solid var(--border);
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.suggestions::-webkit-scrollbar { display: none; }
.suggestion {
  flex: none;
  display: flex;
  border-right: 1px solid var(--border);
}
.suggestion button {
  min-height: 2.75rem;
  border: 0;
  border-radius: 0;
  background: none;
  cursor: pointer;
}
.suggestion-add { padding: 0 0.35rem 0 0.9rem; font-weight: 600; white-space: nowrap; }
.suggestion-add span { color: var(--accent); font-weight: 800; }
.suggestion-forget { padding: 0 0.8rem 0 0.35rem; color: var(--text-muted); font-size: 0.75rem; }
.suggestion button:active { background: var(--surface-2); }

.add-form { display: flex; height: var(--row-height); }
.add-form .input {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 0 0.9rem;
  border: 0;
  border-radius: 0;
  background: none;
  font-size: 1.05rem;
}
/* The outline goes inside, as there is no room around the cell. */
.add-form .input:focus-visible { outline-offset: -3px; }
/* The same quantity cell as in the rows above. */
.add-qty {
  align-self: stretch;
  border-left: 1px solid var(--border);
  border-radius: 0;
}
.add-qty :deep(.step) { height: 100%; border-radius: 0; }
/* The same flat green as the title, as a cell. */
.add-button {
  flex: none;
  width: var(--row-height);
  height: 100%;
  min-height: 0;
  border: 0;
  border-radius: 0;
  background: #16a34a;
  color: #fff;
}
.add-button:hover { background: #16a34a; filter: brightness(1.06); }
.add-button:active:not(:disabled) { transform: none; filter: brightness(0.9); }
.add-button:disabled { opacity: 0.45; filter: none; }
</style>
