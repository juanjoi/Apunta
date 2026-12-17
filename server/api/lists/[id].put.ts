import { putListSchema } from '#shared/schemas'
import { setResponseStatus } from 'h3'
import { defineApiHandler, parseBody, routeId } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  const id = routeId(event)
  const body = await parseBody(event, putListSchema)
  const { list, created } = await (await useService()).putList(id, body)
  if (created) setResponseStatus(event, 201)
  return list
})
