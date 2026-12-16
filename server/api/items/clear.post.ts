import { clearSchema } from '#shared/schemas'
import { defineApiHandler, parseBody } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  const body = await parseBody(event, clearSchema)
  const removed = await (await useService()).clear(body)
  return { removed }
})
