<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

/**
 * − n + to change how many to buy with one tap (RF-16). Disabled, it only
 * shows the quantity, with the same look, as in the cart. Removable, at 1
 * the − becomes a bin that removes the product (RF-17).
 */
const props = defineProps<{ modelValue: number, label: string, disabled?: boolean, removable?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [number], 'remove': [] }>()

const bin = computed(() => props.removable && !props.disabled && props.modelValue <= 1)

function less() {
  if (bin.value) emit('remove')
  else change(-1)
}

function change(by: number) {
  const next = Math.min(Math.max(props.modelValue + by, 1), LIMITS.quantity)
  if (next !== props.modelValue) emit('update:modelValue', next)
}
</script>

<template>
  <span
    class="stepper"
    :class="{ off: disabled }"
    role="group"
    :aria-label="`Cantidad de ${label}`"
  >
    <!-- pointerdown.prevent keeps the keyboard open in the add bar. -->
    <button
      type="button"
      class="step"
      :class="{ bin }"
      :aria-label="bin ? `Quitar ${label}` : `Uno menos de ${label}`"
      :disabled="disabled || (modelValue <= 1 && !bin)"
      @pointerdown.prevent
      @click.stop="less"
    >
      <!-- Both glyphs stay rendered and cross-fade, so − ↔ bin never jumps. -->
      <svg
        class="glyph glyph-minus"
        viewBox="0 0 24 24"
        width="16"
        height="16"
        aria-hidden="true"
      ><path
        d="M6 12h12"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
      /></svg>
      <svg
        v-if="removable"
        class="glyph glyph-bin"
        viewBox="0 0 24 24"
        width="17"
        height="17"
        aria-hidden="true"
      ><path
        d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      /></svg>
    </button>
    <output
      class="value"
      aria-live="polite"
    >{{ modelValue }}</output>
    <button
      type="button"
      class="step"
      :aria-label="`Uno más de ${label}`"
      :disabled="disabled || modelValue >= LIMITS.quantity"
      @pointerdown.prevent
      @click.stop="change(1)"
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        aria-hidden="true"
      ><path
        d="M12 6v12M6 12h12"
        stroke="currentColor"
        stroke-width="3"
        stroke-linecap="round"
      /></svg>
    </button>
  </span>
</template>

<style scoped>
.stepper {
  flex: none;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  background: none; /* The row or cell colour shows through. */
  color: var(--accent-strong);
}
/* 44 px tall to tap (RNF-01), drawn smaller inside the pill. */
.step {
  display: grid;
  place-items: center;
  width: 2.1rem;
  height: 2.75rem;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: none;
  color: inherit;
  cursor: pointer;
  transition: transform 0.12s ease, background-color 0.12s ease, opacity 0.3s ease;
}
.glyph {
  grid-area: 1 / 1;
  transition:
    opacity 0.3s ease,
    transform 0.35s cubic-bezier(0.45, 0, 0.15, 1);
}
.step.bin .glyph-minus { opacity: 0; transform: scale(0.4); }
.step:not(.bin) .glyph-bin { opacity: 0; transform: scale(0.4); }
@media (prefers-reduced-motion: reduce) {
  .glyph { transition: none; }
}
.step:active:not(:disabled) { transform: scale(0.85); background: color-mix(in srgb, var(--accent) 18%, transparent); }
.step:disabled { opacity: 0.35; cursor: default; }
.off { color: var(--text-muted); }
.off .step:disabled { opacity: 0.25; }
.value {
  min-width: 1.1rem;
  text-align: center;
  font-size: 1.05rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
</style>
