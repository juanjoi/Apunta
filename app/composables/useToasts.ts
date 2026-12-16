export type Toast = {
  id: number
  message: string
  action?: { label: string, run: () => void }
}

const toasts = ref<Toast[]>([])
let next = 1

/** Short notices at the bottom of the screen, optionally with an action such as Undo (RF-14). */
export function useToasts() {
  function dismiss(id: number) {
    toasts.value = toasts.value.filter(toast => toast.id !== id)
  }

  function show(message: string, action?: Toast['action'], timeout = action ? 6000 : 4000) {
    const toast = { id: next++, message, action }
    toasts.value = [...toasts.value.slice(-2), toast]
    setTimeout(() => dismiss(toast.id), timeout)
  }

  return { toasts: readonly(toasts), show, dismiss }
}
