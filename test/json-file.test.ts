import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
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
    await service.putItem(ulid(), { name: 'Leche' })

    const saved = JSON.parse(await readFile(join(dir, 'apunta.json'), 'utf8'))
    expect(saved.schemaVersion).toBe(1)
    expect(saved.items).toHaveLength(1)

    const reopened = new Service(await JsonFileStore.open(dir))
    expect(reopened.list().items).toHaveLength(1)
  })

  it('keeps the previous version as .bak', async () => {
    const service = new Service(await JsonFileStore.open(dir))
    await service.putItem(ulid(), { name: 'Pan' })
    const backup = JSON.parse(await readFile(join(dir, 'apunta.json.bak'), 'utf8'))
    expect(backup.items).toHaveLength(0)
  })

  it('gives a position to items saved before there was one', async () => {
    const base = { name: 'x', quantity: '', checked: false, updatedAt: '2026-12-15T10:00:00.000Z', checkedAt: null }
    await writeFile(join(dir, 'apunta.json'), JSON.stringify({
      schemaVersion: 1,
      products: [],
      items: [
        { ...base, id: ulid(), name: 'Segundo', createdAt: '2026-12-15T10:02:00.000Z' },
        { ...base, id: ulid(), name: 'Primero', createdAt: '2026-12-15T10:01:00.000Z' },
      ],
    }))
    const service = new Service(await JsonFileStore.open(dir))
    expect(service.list().items.map(i => [i.name, i.position])).toEqual([['Segundo', 2], ['Primero', 1]])
  })

  it('refuses a file that is not valid', async () => {
    await writeFile(join(dir, 'apunta.json'), JSON.stringify({ schemaVersion: 1, items: 'nope' }))
    await expect(JsonFileStore.open(dir)).rejects.toThrow()
  })
})
