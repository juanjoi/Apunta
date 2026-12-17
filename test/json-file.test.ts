import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ulid } from '#shared/ulid'
import { Service } from '../server/domain/service'
import { JsonFileStore } from '../server/storage/json-file'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'apunta-'))
})

afterEach(async () => {
  await rm(dir, { recursive: true, force: true })
})

describe('JsonFileStore', () => {
  it('creates an empty file and persists every write', async () => {
    const service = new Service(await JsonFileStore.open(dir))
    await service.putItem(ulid(), { listId: service.state().lists[0]!.id, name: 'Leche' })

    const saved = JSON.parse(await readFile(join(dir, 'apunta.json'), 'utf8'))
    expect(saved.schemaVersion).toBe(3)
    expect(saved.items).toHaveLength(1)

    const reopened = new Service(await JsonFileStore.open(dir))
    expect(reopened.state().items).toHaveLength(1)
  })

  it('keeps the previous version as .bak', async () => {
    const service = new Service(await JsonFileStore.open(dir))
    await service.putItem(ulid(), { listId: service.state().lists[0]!.id, name: 'Pan' })
    const backup = JSON.parse(await readFile(join(dir, 'apunta.json.bak'), 'utf8'))
    expect(backup.items).toHaveLength(0)
  })

  it('migrates a version 1 file: positions and whole-number quantities', async () => {
    const base = { checked: false, updatedAt: '2026-12-15T10:00:00.000Z', checkedAt: null }
    await writeFile(join(dir, 'apunta.json'), JSON.stringify({
      schemaVersion: 1,
      products: [{ id: ulid(), name: 'Pan', key: 'pan', lastQuantity: '2 barras', uses: 3, lastUsedAt: base.updatedAt }],
      items: [
        { ...base, id: ulid(), name: 'Pan', quantity: '2 barras', createdAt: '2026-12-15T10:02:00.000Z' },
        { ...base, id: ulid(), name: 'Leche', quantity: '', createdAt: '2026-12-15T10:01:00.000Z' },
      ],
    }))
    const service = new Service(await JsonFileStore.open(dir))
    const { items, products } = service.state()
    expect(items.map(i => [i.name, i.position, i.quantity])).toEqual([['Pan', 2, 2], ['Leche', 1, 1]])
    expect(products[0]).not.toHaveProperty('lastQuantity')
    expect(service.state().lists.map(l => l.name)).toEqual(['Compra'])

    const saved = JSON.parse(await readFile(join(dir, 'apunta.json'), 'utf8'))
    expect(saved.schemaVersion).toBe(3)
    const files = await readdir(dir)
    expect(files.some(file => file.endsWith('.pre-migration'))).toBe(true)
  })

  it('refuses a file that is not valid', async () => {
    await writeFile(join(dir, 'apunta.json'), JSON.stringify({ schemaVersion: 3, lists: [], items: 'nope', products: [] }))
    await expect(JsonFileStore.open(dir)).rejects.toThrow()
  })
})
