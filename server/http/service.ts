import { resolve } from 'node:path'
import { Service } from '../domain/service'
import { JsonFileStore } from '../storage/json-file'

let service: Promise<Service> | null = null

/** The application service, opened lazily over the JSON file store. */
export function useService(): Promise<Service> {
  service ??= openService().catch((error) => {
    service = null
    throw error
  })
  return service
}

async function openService() {
  const { dataDir } = useRuntimeConfig()
  const dir = resolve(dataDir)
  const store = await JsonFileStore.open(dir)
  console.info(`[storage] data loaded from ${dir}`)
  return new Service(store)
}
