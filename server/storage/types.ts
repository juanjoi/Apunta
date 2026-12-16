import { SCHEMA_VERSION, type Data } from '#shared/schemas'

/**
 * Storage contract. The whole dataset fits in memory: reads are served from
 * memory and every write runs serially and is persisted before resolving.
 */
export interface Store {
  /** Changes on every successful write. Used by `/api/changes` (RF-31). */
  readonly revision: string

  /** Runs a read-only function over the current data. */
  read<T>(fn: (data: Readonly<Data>) => T): T

  /**
   * Runs a mutation over the data and persists it. Writes are serialized; if
   * the function throws, nothing changes.
   */
  write<T>(fn: (data: Data) => T): Promise<T>

  /** Whether the storage is available, for the health check. */
  healthy(): Promise<boolean>
}

export function emptyData(): Data {
  return { schemaVersion: SCHEMA_VERSION, items: [], products: [] }
}
