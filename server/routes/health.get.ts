import { defineEventHandler, setResponseStatus } from 'h3'
import { useService } from '../http/service'

export default defineEventHandler(async (event) => {
  try {
    await useService()
    return { status: 'ok' }
  }
  catch {
    setResponseStatus(event, 503)
    return { status: 'unavailable' }
  }
})
