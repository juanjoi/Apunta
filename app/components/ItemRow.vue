<script setup lang="ts">
import { LIMITS, type Item } from '#shared/schemas'

const props = defineProps<{ item: Item, flash?: boolean }>()
const list = useList()

const editing = ref(false)
const name = ref('')
const quantity = ref('')
const nameInput = ref<HTMLInputElement>()

async function edit() {
  name.value = props.item.name
  quantity.value = props.item.quantity
  editing.value = true
  await nextTick()
  nameInput.value?.focus()
}

function save() {
  if (!name.value.trim()) return
  if (name.value.trim() !== props.item.name || quantity.value.trim() !== props.item.quantity) {
    list.update(props.item.id, { name: name.value, quantity: quantity.value })
  }
  editing.value = false
}

function remove() {
  editing.value = false
  list.remove(props.item.id)
}
</script>

<template>
  <li
    :id="`item-${item.id}`"
    :data-id="item.id"
    class="item"
    :class="{ checked: item.checked, flash, editing }"
  >
    <template v-if="!editing">
      <span
        v-if="!item.checked"
        class="grip"
        title="Arrastra para cambiar el orden"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 10 16"
          width="10"
          height="16"
        >
          <circle
            cx="2"
            cy="2"
            r="1.6"
          /><circle
            cx="8"
            cy="2"
            r="1.6"
          />
          <circle
            cx="2"
            cy="8"
            r="1.6"
          /><circle
            cx="8"
            cy="8"
            r="1.6"
          />
          <circle
            cx="2"
            cy="14"
            r="1.6"
          /><circle
            cx="8"
            cy="14"
            r="1.6"
          />
        </svg>
      </span>
      <button
        class="tick"
        role="checkbox"
        :aria-checked="item.checked"
        @click="list.toggle(item.id)"
      >
        <span
          class="box"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
          ><path
            d="M5 12.5l4.5 4.5L19 7.5"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          /></svg>
        </span>
        <span class="name">{{ item.name }}</span>
        <span
          v-if="item.quantity"
          class="qty"
        >{{ item.quantity }}</span>
      </button>
      <button
        class="btn btn-ghost btn-icon edit"
        :aria-label="`Editar ${item.name}`"
        @click="edit"
      >
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          aria-hidden="true"
        ><path
          d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
        /></svg>
      </button>
    </template>

    <form
      v-else
      class="editor"
      @submit.prevent="save"
      @keydown.esc="editing = false"
    >
      <div class="editor-fields">
        <input
          ref="nameInput"
          v-model="name"
          class="input"
          aria-label="Producto"
          :maxlength="LIMITS.name"
          autocomplete="off"
          enterkeyhint="done"
        >
        <input
          v-model="quantity"
          class="input qty-input"
          aria-label="Cantidad"
          placeholder="Cantidad"
          :maxlength="LIMITS.quantity"
          autocomplete="off"
          enterkeyhint="done"
        >
      </div>
      <div class="editor-actions">
        <button
          type="button"
          class="btn btn-ghost btn-danger"
          @click="remove"
        >
          Quitar
        </button>
        <span class="grow" />
        <button
          type="button"
          class="btn btn-ghost"
          @click="editing = false"
        >
          Cancelar
        </button>
        <button
          type="submit"
          class="btn btn-primary"
          :disabled="!name.trim()"
        >
          Guardar
        </button>
      </div>
    </form>
  </li>
</template>

<style scoped>
.item {
  display: flex;
  align-items: stretch;
  margin-bottom: 0.5rem;
  border-radius: var(--radius);
  background: var(--surface);
  box-shadow: var(--shadow);
  transition: background-color 0.2s ease, opacity 0.2s ease;
}
.item.flash { animation: flash 1.2s ease-out; }
.grip {
  flex: none;
  align-self: stretch;
  display: grid;
  place-items: center;
  width: 2.25rem;
  margin-right: -0.6rem;
  color: var(--border-strong);
  cursor: grab;
  /* The handle never scrolls the page, so a drag is never taken for a scroll. */
  touch-action: none;
}
.grip svg { fill: currentColor; }
.grip:active { color: var(--accent); cursor: grabbing; }
.tick {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 3.5rem;
  padding: 0.5rem 0.25rem 0.5rem 0.9rem;
  border: 0;
  background: none;
  text-align: left;
  cursor: pointer;
}
.box {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border: 2.5px solid var(--border-strong);
  border-radius: 50%;
  color: transparent;
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}
.tick:active .box { transform: scale(0.88); }
.name {
  flex: 1;
  min-width: 0;
  font-size: 1.1rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.qty {
  flex: none;
  max-width: 40%;
  padding: 0.15rem 0.6rem;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent-strong);
  font-size: 0.9rem;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.edit { flex: none; align-self: center; margin-right: 0.25rem; color: var(--text-muted); }

.checked { background: var(--surface-done); box-shadow: none; }
.checked .box { background: var(--accent); border-color: var(--accent); color: var(--accent-text); }
.checked .name { color: var(--text-muted); text-decoration: line-through; text-decoration-thickness: 2px; font-weight: 500; }
.checked .qty { background: transparent; color: var(--text-muted); }

.editor { flex: 1; display: grid; gap: 0.5rem; padding: 0.6rem; }
.editor-fields { display: flex; gap: 0.5rem; }
.qty-input { flex: 0 0 7.5rem; }
.editor-actions { display: flex; align-items: center; gap: 0.25rem; }
.grow { flex: 1; }

@keyframes flash {
  0%, 40% { background: var(--flash); }
}
</style>
