<script setup lang="ts">
const { toasts, dismiss } = useToasts()

function run(id: number, action: () => void) {
  dismiss(id)
  action()
}
</script>

<template>
  <div
    class="toasts"
    role="status"
    aria-live="polite"
  >
    <div
      v-for="toast in toasts"
      :key="toast.id"
      class="toast"
    >
      <span>{{ toast.message }}</span>
      <button
        v-if="toast.action"
        class="btn btn-ghost toast-action"
        @click="run(toast.id, toast.action.run)"
      >
        {{ toast.action.label }}
      </button>
      <button
        class="btn btn-ghost btn-icon"
        aria-label="Cerrar aviso"
        @click="dismiss(toast.id)"
      >
        ✕
      </button>
    </div>
  </div>
</template>

<style scoped>
.toasts {
  position: fixed;
  inset: auto 0 var(--addbar-space) 0;
  display: grid;
  justify-items: center;
  gap: 0.5rem;
  pointer-events: none;
  z-index: 50;
  padding: 0 0.5rem;
}
.toast {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  max-width: 32rem;
  padding: 0.25rem 0.25rem 0.25rem 1rem;
  border-radius: 999px;
  background: #1c2a1f;
  color: #f8fafc;
  animation: pop-in 0.18s ease-out;
  box-shadow: 0 4px 16px rgb(0 0 0 / 0.3);
}
.toast .btn { color: #f8fafc; }
.toast .btn:hover { background: rgb(255 255 255 / 0.1); }
.toast-action { font-weight: 800; color: #86efac !important; }
</style>
