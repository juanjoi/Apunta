<script setup lang="ts">
import { LIMITS, type Item } from '#shared/schemas'

const props = defineProps<{ item: Item, flash?: boolean }>()
const list = useList()

const editing = ref(false)
const name = ref('')
const nameInput = ref<HTMLInputElement>()

/** The last word goes with the pencil, so the pencil never wraps alone. */
const words = computed(() => {
  const name = props.item.name
  const cut = name.lastIndexOf(' ')
  return { head: cut === -1 ? '' : name.slice(0, cut + 1), tail: name.slice(cut + 1) }
})

/** The pencil only renames (RF-12); the quantity has its own − and +. */
async function edit() {
  name.value = props.item.name
  editing.value = true
  await nextTick()
  nameInput.value?.select()
}

function save() {
  if (!name.value.trim()) return
  if (name.value.trim() !== props.item.name) list.rename(props.item.id, name.value)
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
      <!-- In the cart there is nothing to drag, but the space stays so rows line up. -->
      <span
        v-if="item.checked"
        class="grip"
        aria-hidden="true"
      />
      <span
        v-else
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

      <!-- A tap anywhere on the row checks it (RF-10); the buttons inside stop it. -->
      <div
        class="row"
        @click="list.toggle(item.id)"
      >
        <button
          class="box"
          role="checkbox"
          :aria-checked="item.checked"
          :aria-label="item.name"
          @click.stop="list.toggle(item.id)"
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            aria-hidden="true"
          ><path
            d="M5 12.5l4.5 4.5L19 7.5"
            fill="none"
            stroke="currentColor"
            stroke-width="3"
            stroke-linecap="round"
            stroke-linejoin="round"
          /></svg>
        </button>

        <span class="title">
          <span class="name">{{ words.head }}</span><span class="tail"><span class="name">{{ words.tail }}</span><button
            class="edit"
            :aria-label="`Cambiar el nombre de ${item.name}`"
            @click.stop="edit"
          >
            <svg
              viewBox="0 0 24 24"
              width="16"
              height="16"
              aria-hidden="true"
            ><path
              d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              stroke-linejoin="round"
            /></svg>
          </button></span>
        </span>

        <!-- In the cart the quantity shows the same way, without changing it. -->
        <QuantityStepper
          :model-value="item.quantity"
          :label="item.name"
          :disabled="item.checked"
          removable
          @update:model-value="quantity => list.setQuantity(item.id, quantity)"
          @remove="list.remove(item.id)"
        />
      </div>
    </template>

    <form
      v-else
      class="editor"
      @submit.prevent="save"
      @keydown.esc="editing = false"
    >
      <input
        ref="nameInput"
        v-model="name"
        class="input"
        aria-label="Nombre del producto"
        :maxlength="LIMITS.name"
        autocomplete="off"
        enterkeyhint="done"
      >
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
/* Rows from edge to edge, one after the other, like the cells of the top bar. */
.item {
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
  transition: background-color 0.2s ease, opacity 0.2s ease;
}
.item.flash { animation: flash 1.2s ease-out; }
.grip {
  flex: none;
  align-self: stretch;
  display: grid;
  place-items: center;
  width: 2rem;
  margin-right: -0.5rem;
  color: var(--border-strong);
  cursor: grab;
  /* The handle never scrolls the page, so a drag is never taken for a scroll. */
  touch-action: none;
}
.grip svg { fill: currentColor; }
.grip:active { color: var(--accent); cursor: grabbing; }
.checked .grip { cursor: default; }
.row {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 3.5rem;
  padding: 0.35rem 0.75rem;
  cursor: pointer;
}
/* The quantity is one more cell on the right, the full height of the row. */
.row > .stepper {
  align-self: stretch;
  margin: -0.35rem -0.75rem -0.35rem 0;
  border-left: 1px solid var(--border);
  border-radius: 0;
}
.row > .stepper :deep(.step) {
  height: 100%;
  border-radius: 0;
}
.box {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  padding: 0;
  border: 2.5px solid var(--border-strong);
  border-radius: 50%;
  background: none;
  color: transparent;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}
.row:active .box { transform: scale(0.88); }
/* The pencil follows the end of the name, even when it wraps. */
.title {
  flex: 1;
  min-width: 0;
  font-size: 1.1rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}
.tail { white-space: nowrap; }
.edit {
  display: inline-grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  margin: -0.4rem 0 -0.4rem 0.1rem;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--text-muted);
  vertical-align: middle;
  cursor: pointer;
}
.edit:hover { background: var(--surface-2); }

.checked { background: var(--surface-done); }
.checked .box { background: var(--accent); border-color: var(--accent); color: var(--accent-text); }
.checked .name { color: var(--text-muted); text-decoration: line-through; text-decoration-thickness: 2px; font-weight: 500; }

.editor { flex: 1; display: grid; gap: 0.5rem; padding: 0.6rem; }
.editor-actions { display: flex; align-items: center; gap: 0.25rem; }
.grow { flex: 1; }

@keyframes flash {
  0%, 40% { background: var(--flash); }
}
</style>
