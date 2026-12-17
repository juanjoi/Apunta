import { defaultListSchema } from '#shared/schemas'
import { defineApiHandler, noContent, parseBody } from '../http/handler'
import { useService } from '../http/service'

export default defineApiHandler(async (event) => {
  const body = await parseBody(event, defaultListSchema)
  await (await useService()).setDefaultList(body)
  return noContent(event)
})
