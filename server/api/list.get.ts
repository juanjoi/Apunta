import type { List } from '#shared/schemas'
import { defineApiHandler } from '../http/handler'
import { useService } from '../http/service'

export default defineApiHandler(async (): Promise<List> => {
  const service = await useService()
  return { ...service.list(), revision: service.revision }
})
