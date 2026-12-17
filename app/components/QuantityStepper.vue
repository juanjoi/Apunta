<script setup lang="ts">
import { LIMITS } from '#shared/schemas'

/**
 * − n + to change how many to buy with one tap (RF-16). Disabled, it only
 * shows the quantity, with the same look, as in the cart.
 */
const props = defineProps<{ modelValue: number, label: string, disabled?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [number] }>()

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
      :aria-label="`Uno menos de ${label}`"
      :disabled="disabled || modelValue <= 1"
      @pointerdown.prevent
      @click.stop="change(-1)"
    >
      <svg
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
  background: var(--accent-soft);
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
  transition: transform 0.12s ease, background-color 0.12s ease;
}
.step:active:not(:disabled) { transform: scale(0.85); background: color-mix(in srgb, var(--accent) 18%, transparent); }
.step:disabled { opacity: 0.35; cursor: default; }
.off { background: var(--surface-2); color: var(--text-muted); }
.off .step:disabled { opacity: 0.25; }
.value {
  min-width: 1.1rem;
  text-align: center;
  font-size: 1.05rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
</style>
