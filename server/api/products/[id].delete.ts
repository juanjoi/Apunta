import { defineApiHandler, noContent, routeId } from '../../http/handler'
import { useService } from '../../http/service'

export default defineApiHandler(async (event) => {
  await (await useService()).deleteProduct(routeId(event))
  return noContent(event)
})
