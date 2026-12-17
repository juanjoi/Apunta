import { copyFile, mkdir, open, readFile, rename, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { dataSchema, type Data } from '#shared/schemas'
import { MemoryStore } from './memory'
import { migrate } from './migrations'
import { emptyData } from './types'

/**
 * Store backed by a single JSON file (RNF-10): atomic writes through a
 * temporary file and a rename, one serialized writer, the previous
 * version kept as `.bak` and a schema version to migrate the file.
 */
export class JsonFileStore extends MemoryStore {
  private constructor(private readonly file: string, data: Data) {
    super(data)
  }

  static async open(dir: string, fileName = 'apunta.json'): Promise<JsonFileStore> {
    const file = join(dir, fileName)
    await mkdir(dir, { recursive: true })

    let raw: string | null = null
    try {
      raw = await readFile(file, 'utf8')
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }

    if (raw === null) {
      const data = emptyData()
      const store = new JsonFileStore(file, data)
      await store.persist(data)
      return store
    }
    const { data, migrated } = migrate(JSON.parse(raw))
    const parsed = dataSchema.parse(data)
    const store = new JsonFileStore(file, parsed)
    if (migrated) {
      // The file as it was, in case the migration has to be undone.
      await copyFile(file, `${file}.${timestamp()}.pre-migration`)
      await store.persist(parsed)
    }
    return store
  }

  override async healthy() {
    try {
      await stat(dirname(this.file))
      return true
    }
    catch {
      return false
    }
  }

  protected override async persist(data: Data): Promise<void> {
    const tmp = `${this.file}.tmp`
    const handle = await open(tmp, 'w')
    try {
      await handle.writeFile(JSON.stringify(data, null, 2))
      await handle.sync()
    }
    finally {
      await handle.close()
    }
    try {
      await copyFile(this.file, `${this.file}.bak`)
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
    }
    await rename(tmp, this.file)
  }
}

function timestamp() {
  return new Date().toISOString().replace(/[:.]/g, '-')
}
