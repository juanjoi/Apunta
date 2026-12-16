import { problem } from '../http/handler'

/**
 * A known API path with an unsupported method falls through to the SPA
 * renderer. Turn that into a 405 problem instead of serving the app.
 */
export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('render:response', (response, { event }) => {
    if (!event.path.startsWith('/api/')) return
    response.statusCode = 405
    response.statusMessage = 'Method Not Allowed'
    response.headers = { 'content-type': 'application/problem+json' }
    response.body = JSON.stringify(problem(405, 'method_not_allowed', `${event.method} is not allowed here`))
  })
})
