import { patchItemSchema } from '#shared/schemas'
import { defineApiHandler, parseBody, routeId } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const body = await parseBody(event, patchItemSchema)
  return (await useService()).patchItem(id, body)
})
