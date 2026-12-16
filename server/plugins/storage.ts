import { useService } from '../http/service'

/** Opens the storage at startup, so a broken data file shows up at once. */
export default defineNitroPlugin(() => {
  // Prerendering the SPA shell at build time needs no data.
  if (import.meta.prerender) return
  useService().catch(error => console.error('[storage] could not open the data', error))
})
