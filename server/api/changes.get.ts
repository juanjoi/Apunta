import { z } from 'zod'
import type { Changes } from '#shared/schemas'
import { defineApiHandler, parseQuery } from '../http/handler'
import { useService } from '../http/service'

const query = z.object({ since: z.string().max(64).optional() })

export default defineApiHandler(async (event): Promise<Changes> => {
  const { since } = parseQuery(event, query)
  const { revision } = await useService()
  return { revision, changed: since !== revision }
})
