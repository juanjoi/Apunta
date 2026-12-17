<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

/**
 * The bar at the top, one row of square cells from edge to edge: the title,
 * fixed on the left; a tab per list, which scrolls sideways (RF-40); and a
 * fixed + on the right to create one (RF-41). Only the open list shows its
 * actions, so the bar stays clean: the star marks it as the default one
 * (RF-44), the pencil renames it (RF-42) and the bin deletes it after
 * confirming (RF-43).
 */
const list = useList()

const current = computed(() => list.current.value)

/**
 * While sending, the title switches to a loading indicator in the same cell.
 * It only shows if sending takes a moment, so quick changes do not flicker.
 */
const SPINNER_DELAY_MS = 250
const sending = computed(() => list.online.value && list.unsent.value > 0)
const spinner = ref(false)
let spinnerTimer: ReturnType<typeof setTimeout> | undefined
watch(sending, (now) => {
  clearTimeout(spinnerTimer)
  if (now) spinnerTimer = setTimeout(() => (spinner.value = true), SPINNER_DELAY_MS)
  else spinner.value = false
})

const scroller = ref<HTMLElement>()
const nameInput = ref<HTMLInputElement>()
/** Which name is being typed: a new list or the open one. */
const editing = ref<'create' | 'rename' | null>(null)
const name = ref('')
const confirming = ref(false)

/** Whether there are more tabs out of sight on each side, to fade that edge. */
const more = reactive({ left: false, right: false })
/** The line under the open tab, in the strip's own coordinates. */
const indicator = reactive({ left: 0, width: 0 })

/** Same pace as the content sliding in `app.vue` and the tabs resizing in CSS. */
const SWITCH_MS = 500
const ease = cubicBezier(0.45, 0, 0.15, 1)
let frame = 0

const isDefaultList = (id: string) => id === list.defaultListId.value
const pendingIn = (id: string) => list.pendingByList.value.get(id) ?? 0

function activeTab() {
  return scroller.value?.querySelector<HTMLElement>('.tab.active') ?? null
}

function edges() {
  const el = scroller.value
  if (!el) return
  more.left = el.scrollLeft > 2
  more.right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2
}

/** Puts the line under the open tab at once, unless a switch is moving it. */
function measure() {
  edges()
  const tab = activeTab()
  if (frame || !tab) return
  indicator.left = tab.offsetLeft
  indicator.width = tab.offsetWidth
}

/**
 * Where the open tab will be once the tabs have finished resizing: measured
 * on a hidden copy of the strip with no transitions.
 */
function finalLayout(el: HTMLElement) {
  const copy = el.cloneNode(true) as HTMLElement
  copy.classList.add('measuring')
  copy.style.width = `${el.clientWidth}px`
  el.after(copy)
  const tab = copy.querySelector<HTMLElement>('.tab.active')
  const layout = {
    left: tab?.offsetLeft ?? 0,
    width: tab?.offsetWidth ?? 0,
    maxScroll: Math.max(copy.scrollWidth - copy.clientWidth, 0),
  }
  copy.remove()
  return layout
}

/** Where to scroll, starting from `from`, so that the tab is whole in sight. */
function scrollFor(tab: { left: number, width: number, maxScroll: number }, from: number, visible: number) {
  let to = from
  if (tab.left < from) to = tab.left
  else if (tab.left + tab.width > from + visible) to = tab.left + tab.width - visible
  return Math.min(Math.max(to, 0), tab.maxScroll)
}

/**
 * Switching lists. The tabs open and close their actions in CSS; the line
 * and the scroll go to where the new tab will end up with the same easing,
 * so the strip glides instead of jumping.
 */
function animateSwitch(line: { left: number, width: number }) {
  const el = scroller.value
  if (!el || !activeTab()) return
  cancelAnimationFrame(frame)
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : SWITCH_MS
  const to = finalLayout(el)
  const from = { ...line, scroll: el.scrollLeft }
  const scroll = scrollFor(to, from.scroll, el.clientWidth)
  const start = performance.now()
  const step = (now: number) => {
    const t = duration ? Math.min(1, (now - start) / duration) : 1
    const e = ease(t)
    indicator.left = from.left + (to.left - from.left) * e
    indicator.width = from.width + (to.width - from.width) * e
    el.scrollLeft = from.scroll + (scroll - from.scroll) * e
    edges()
    frame = t < 1 ? requestAnimationFrame(step) : 0
    if (!frame) measure()
  }
  frame = requestAnimationFrame(step)
}

// The open tab changes size when its count or name changes: the line follows.
let resizeObserver: ResizeObserver | undefined
function observe() {
  resizeObserver?.disconnect()
  resizeObserver = new ResizeObserver(measure)
  if (scroller.value) resizeObserver.observe(scroller.value)
  const tab = activeTab()
  if (tab) resizeObserver.observe(tab)
}
onMounted(async () => {
  await nextTick()
  observe()
  measure()
  const el = scroller.value
  if (el && activeTab()) el.scrollLeft = scrollFor(finalLayout(el), el.scrollLeft, el.clientWidth)
})
onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  cancelAnimationFrame(frame)
})

// Also when the list changes from the address or Back.
watch(() => current.value?.id, async () => {
  // Where the line is now, before the tabs change.
  const line = { left: indicator.left, width: indicator.width }
  await nextTick()
  animateSwitch(line)
  observe()
})
watch(() => [list.lists.value.length, editing.value], () => nextTick(measure))

function choose(id: string) {
  if (editing.value) return
  list.open(id)
}

async function startEditing(mode: 'create' | 'rename') {
  name.value = mode === 'rename' ? current.value?.name ?? '' : ''
  editing.value = mode
  await nextTick()
  nameInput.value?.focus()
  nameInput.value?.select()
  nameInput.value?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
}

function saveName() {
  const mode = editing.value
  editing.value = null
  const value = name.value.trim()
  if (!value) return
  if (mode === 'create') list.createList(value)
  else if (mode === 'rename' && current.value && value !== current.value.name) list.renameList(current.value.id, value)
}

function cancelEditing() {
  editing.value = null
}

function setDefault() {
  if (current.value) list.setDefault(current.value.id)
}

function confirmDelete() {
  if (current.value) list.deleteList(current.value.id)
  confirming.value = false
}

const productsText = (n: number) => n === 1 ? 'su producto' : `sus ${n} productos`
</script>

<template>
  <div class="bar">
    <!--
      While sending, the title gives way to the loading indicator in the same
      cell. Both share one grid cell and cross-fade, so nothing moves.
    -->
    <div class="cell title">
      <div
        class="face"
        :class="{ hidden: spinner }"
        :aria-hidden="spinner"
      >
        <h1 class="brand">
          ¡Apunta!
        </h1>
      </div>
      <div
        class="face loading"
        :class="{ hidden: !spinner }"
        :aria-hidden="!spinner"
        role="status"
      >
        <span
          class="ring"
          aria-hidden="true"
        />
        <span>Guardando…</span>
      </div>
    </div>

    <nav
      v-if="current"
      ref="scroller"
      class="tabs"
      :class="{ 'more-left': more.left, 'more-right': more.right }"
      aria-label="Listas"
      @scroll.passive="measure"
    >
      <!--
        Every tab has every action; only the open one shows them. They open
        and close in CSS, so switching resizes the tabs smoothly.
      -->
      <div
        v-for="entry in list.lists.value"
        :key="entry.id"
        class="tab"
        :class="{ active: entry.id === current.id }"
        :role="entry.id === current.id ? undefined : 'button'"
        :tabindex="entry.id === current.id ? undefined : 0"
        :aria-current="entry.id === current.id || undefined"
        @click="entry.id !== current.id && choose(entry.id)"
        @keydown.enter="entry.id !== current.id && choose(entry.id)"
      >
        <button
          type="button"
          class="act icon star"
          :class="{ on: isDefaultList(entry.id) }"
          :tabindex="entry.id === current.id ? 0 : -1"
          :aria-hidden="entry.id !== current.id"
          :aria-pressed="isDefaultList(entry.id)"
          :title="isDefaultList(entry.id) ? 'Es la lista predeterminada' : 'Hacer predeterminada'"
          :aria-label="isDefaultList(entry.id) ? 'Es la lista predeterminada' : `Hacer «${entry.name}» la lista predeterminada`"
          @click="setDefault"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
          >
            <path
              d="M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.5l-5.4 2.9 1.2-5.9-4.4-4.1 6-.7z"
              :fill="isDefaultList(entry.id) ? 'currentColor' : 'none'"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <input
          v-if="entry.id === current.id && editing === 'rename'"
          ref="nameInput"
          v-model="name"
          class="name-input"
          :maxlength="LIMITS.listName"
          aria-label="Nombre de la lista"
          enterkeyhint="done"
          @keydown.enter.prevent="saveName"
          @keydown.esc.prevent="cancelEditing"
          @blur="saveName"
        >
        <span
          v-else
          class="name"
        >{{ entry.name }}</span>
        <span
          v-if="pendingIn(entry.id) && !(entry.id === current.id && editing === 'rename')"
          class="act dot"
          :aria-hidden="entry.id !== current.id"
          :aria-label="`${pendingIn(entry.id)} por comprar`"
        >{{ pendingIn(entry.id) }}</span>
        <button
          type="button"
          class="act icon"
          :tabindex="entry.id === current.id ? 0 : -1"
          :aria-hidden="entry.id !== current.id"
          title="Cambiar el nombre"
          :aria-label="`Cambiar el nombre de «${entry.name}»`"
          @pointerdown.prevent
          @click="editing === 'rename' ? saveName() : startEditing('rename')"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
          >
            <path
              d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
        <button
          v-if="list.lists.value.length > 1"
          type="button"
          class="act icon bin"
          :tabindex="entry.id === current.id ? 0 : -1"
          :aria-hidden="entry.id !== current.id"
          title="Borrar la lista"
          :aria-label="`Borrar «${entry.name}»`"
          @click="confirming = true"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            aria-hidden="true"
          >
            <path
              d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
        </button>
      </div>
      <div
        v-if="editing === 'create'"
        class="tab new"
      >
        <input
          ref="nameInput"
          v-model="name"
          class="name-input"
          :maxlength="LIMITS.listName"
          placeholder="Nueva lista"
          aria-label="Nombre de la nueva lista"
          enterkeyhint="done"
          @keydown.enter.prevent="saveName"
          @keydown.esc.prevent="cancelEditing"
          @blur="saveName"
        >
      </div>
      <span
        class="indicator"
        :style="{ transform: `translateX(${indicator.left}px)`, width: `${indicator.width}px` }"
        aria-hidden="true"
      />
    </nav>

    <button
      type="button"
      class="cell add"
      title="Nueva lista"
      aria-label="Nueva lista"
      @pointerdown.prevent
      @click="editing === 'create' ? saveName() : startEditing('create')"
    >
      <svg
        viewBox="0 0 24 24"
        width="22"
        height="22"
        aria-hidden="true"
      >
        <path
          d="M12 5v14M5 12h14"
          fill="none"
          stroke="currentColor"
          stroke-width="2.6"
          stroke-linecap="round"
        />
      </svg>
    </button>

    <!-- Teleported: the header's blur would trap a fixed element inside it. -->
    <Teleport to="body">
      <div
        v-if="confirming"
        class="backdrop"
        @click="confirming = false"
      />
      <Transition name="drop">
        <div
          v-if="confirming && current"
          class="confirm"
          role="alertdialog"
          aria-labelledby="confirm-title"
          @keydown.esc="confirming = false"
        >
          <p
            id="confirm-title"
            class="confirm-title"
          >
            ¿Borrar «{{ current.name }}»?
          </p>
          <p class="confirm-text">
            <template v-if="list.items.value.length">
              Se borrarán también {{ productsText(list.items.value.length) }}.
            </template>
            No se puede deshacer.
          </p>
          <div class="confirm-buttons">
            <button
              type="button"
              class="btn btn-ghost"
              @click="confirming = false"
            >
              Cancelar
            </button>
            <button
              type="button"
              class="btn btn-danger-solid"
              @click="confirmDelete"
            >
              Borrar
            </button>
          </div>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.bar {
  --bar-height: 3.25rem;
  display: flex;
  height: var(--bar-height);
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.cell {
  flex: none;
  display: grid;
  place-items: center;
  height: 100%;
}

/* Title */
/*
 * One flat green, the same for the title and the line under the open tab,
 * in light and dark mode: dark enough for white letters.
 */
.bar { --brand: #16a34a; }
.title {
  position: relative;
  padding: 0 0.6rem 0 calc(0.6rem + env(safe-area-inset-left));
  background: var(--brand);
  color: #fff;
}
.face {
  grid-area: 1 / 1;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  transition: opacity 0.35s ease, transform 0.35s ease;
}
.face.hidden { opacity: 0; transform: scale(0.92); pointer-events: none; }
.brand { font-size: 1.2rem; color: inherit; }
/* Laid over the title, so the cell is only as wide as the title. */
.loading {
  position: absolute;
  inset: 0;
  justify-content: center;
  gap: 0.3rem;
  font-size: 0.66rem;
  font-weight: 800;
  white-space: nowrap;
}
.ring {
  flex: none;
  width: 1rem;
  height: 1rem;
  border: 2.5px solid rgb(255 255 255 / 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

/* Lists */
.tabs {
  position: relative;
  flex: 1;
  min-width: 0;
  display: flex;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.tabs::-webkit-scrollbar { display: none; }
.tabs.more-left { mask-image: linear-gradient(to right, transparent, #000 1rem); }
.tabs.more-right { mask-image: linear-gradient(to left, transparent, #000 1rem); }
.tabs.more-left.more-right { mask-image: linear-gradient(to right, transparent, #000 1rem, #000 calc(100% - 1rem), transparent); }

.tab {
  --switch: 0.5s cubic-bezier(0.45, 0, 0.15, 1);
  flex: none;
  display: flex;
  align-items: center;
  max-width: 15rem;
  height: 100%;
  padding: 0 0.8rem;
  overflow: hidden;
  border-right: 1px solid var(--border);
  background: transparent;
  color: var(--text-muted);
  font-size: 0.95rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: padding var(--switch), background-color var(--switch), color var(--switch);
}
.tab:active:not(.active) { background: var(--surface-2); }
.tab.active {
  padding: 0 0.25rem;
  background: var(--accent-soft);
  color: var(--accent-strong);
  cursor: default;
}
.tab.new { padding: 0 0.5rem; background: var(--accent-soft); cursor: default; }
.name {
  min-width: 0;
  max-width: 10rem;
  padding: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: max-width var(--switch), padding var(--switch);
}
.tab.active .name { max-width: 6rem; padding: 0 0.15rem; }

/*
 * The actions of a tab, folded away while it is not the open one. They
 * unfold and grow as it opens, and fold back as it closes.
 */
.act {
  max-width: 0;
  margin: 0;
  overflow: hidden;
  transform: scale(0.3);
  pointer-events: none;
  transition: max-width var(--switch), margin var(--switch), transform var(--switch);
}
.tab.active .act {
  max-width: 2rem;
  transform: none;
  pointer-events: auto;
}
.tab.active .dot { margin: 0 0.1rem; }

/* Hidden copy of the strip, to measure where the tabs will end up. */
.tabs.measuring {
  position: absolute;
  visibility: hidden;
  pointer-events: none;
}
.measuring .tab,
.measuring .name,
.measuring .act { transition: none; }

.indicator {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 3px;
  background: var(--brand);
  pointer-events: none;
}

.name-input {
  width: 6.5rem;
  height: 2rem;
  padding: 0 0.45rem;
  border: 1px solid var(--accent);
  border-radius: 0;
  background: var(--surface);
  font-weight: 700;
  outline: none;
}

.dot {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.3rem;
  height: 1.3rem;
  border-radius: 50%;
  background: var(--accent);
  color: var(--accent-text);
  font-size: 0.72rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.6rem;
  height: 2.25rem;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: none;
  color: inherit;
  opacity: 0.75;
  cursor: pointer;
}
.icon:hover,
.icon:active { opacity: 1; background: color-mix(in srgb, currentColor 12%, transparent); }
.star.on { color: #eab308; opacity: 1; }
.bin:hover,
.bin:active { color: var(--danger); }

/* New list */
.add {
  width: calc(var(--bar-height) + env(safe-area-inset-right));
  padding: 0 env(safe-area-inset-right) 0 0;
  border: 0;
  border-left: 1px solid var(--border);
  border-radius: 0;
  background: var(--surface);
  color: var(--accent);
  cursor: pointer;
}
.add:active { background: var(--surface-2); }

@media (prefers-reduced-motion: reduce) {
  .tab, .name, .act { transition: none; }
}

/* Delete confirmation */
.backdrop { position: fixed; inset: 0; z-index: 40; background: rgb(0 0 0 / 0.25); }
.confirm {
  position: fixed;
  z-index: 41;
  top: calc(4rem + env(safe-area-inset-top));
  left: 50%;
  width: min(22rem, calc(100vw - 1.5rem));
  transform: translateX(-50%);
  display: grid;
  gap: 0.6rem;
  padding: 1rem;
  border: 1px solid var(--border);
  border-radius: 18px;
  background: var(--surface);
  box-shadow: 0 16px 40px rgb(0 0 0 / 0.22);
}
.confirm-title { font-weight: 800; }
.confirm-text { color: var(--text-muted); font-size: 0.95rem; }
.confirm-buttons { display: flex; justify-content: flex-end; gap: 0.4rem; }
.btn-danger-solid { background: var(--danger); border-color: var(--danger); color: #fff; }
.btn-danger-solid:hover { background: var(--danger); filter: brightness(1.08); }
.drop-enter-active,
.drop-leave-active { transition: opacity 0.18s ease, transform 0.18s ease; }
.drop-enter-from,
.drop-leave-to { opacity: 0; transform: translateX(-50%) translateY(-6px); }
</style>
