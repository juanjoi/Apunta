import type { State } from '#shared/schemas'
import { defineApiHandler } from '../http/handler'
import { useService } from '../http/service'

export default defineApiHandler(async (): Promise<State> => {
  const service = await useService()
  return { ...service.state(), revision: service.revision }
})
