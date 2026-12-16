import type { Data } from '#shared/schemas'
import { emptyData, type Store } from './types'

/**
 * In-memory store. Base for the JSON file store and used on its own in tests.
 * Mutations run on a copy, so a failed write leaves the data untouched.
 */
export class MemoryStore implements Store {
  protected data: Data
  private counter = 0
  private readonly bootId = Date.now().toString(36)
  private queue: Promise<unknown> = Promise.resolve()

  constructor(data: Data = emptyData()) {
    this.data = data
  }

  get revision() {
    return `${this.bootId}.${this.counter}`
  }

  read<T>(fn: (data: Readonly<Data>) => T): T {
    return fn(this.data)
  }

  write<T>(fn: (data: Data) => T): Promise<T> {
    const run = async () => {
      const draft = structuredClone(this.data)
      const result = fn(draft)
      await this.persist(draft)
      this.data = draft
      this.counter++
      return result
    }
    const next = this.queue.then(run, run)
    this.queue = next.catch(() => undefined)
    return next
  }

  async healthy() {
    return true
  }

  protected async persist(_data: Data): Promise<void> {}
}
