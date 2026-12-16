import { orderSchema } from '#shared/schemas'
import { defineApiHandler, noContent, parseBody } from '../http/handler'
import { useService } from '../http/service'

export default defineApiHandler(async (event) => {
  const body = await parseBody(event, orderSchema)
  await (await useService()).reorder(body)
  return noContent(event)
})
