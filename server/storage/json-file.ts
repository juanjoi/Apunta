import { copyFile, mkdir, open, readFile, rename, stat } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { dataSchema, type Data } from '#shared/schemas'
import { MemoryStore } from './memory'
import { emptyData } from './types'

/**
 * Store backed by a single JSON file (RNF-10): atomic writes through a
 * temporary file and a rename, one serialized writer and the previous
 * version kept as `.bak`.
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
      const store = new JsonFileStore(file, emptyData())
      await store.persist(emptyData())
      return store
    }
    return new JsonFileStore(file, dataSchema.parse(addPositions(JSON.parse(raw))))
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

/**
 * Files written before items had a position (RF-15) get one, following the
 * order in which they were added.
 */
function addPositions(raw: unknown): unknown {
  const items = (raw as { items?: unknown })?.items
  if (!Array.isArray(items) || items.every(item => typeof item?.position === 'number')) return raw
  const sorted = [...items].sort((a, b) => String(a?.createdAt).localeCompare(String(b?.createdAt)))
  sorted.forEach((item, index) => {
    if (item && typeof item === 'object') item.position ??= index + 1
  })
  return raw
}
