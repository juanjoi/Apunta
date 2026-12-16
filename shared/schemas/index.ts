import { z } from 'zod'

/**
 * Zod schemas are the single definition of every entity: types, client-side
 * validation and server-side validation all come from here.
 */

export const LIMITS = {
  name: 80,
  quantity: 30,
  idsPerRequest: 500,
} as const

export const idSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'Invalid id')
export const dateSchema = z.iso.datetime()

const name = z.string().trim().min(1).max(LIMITS.name)
/** Free text such as "2", "1 kg" or "la grande"; empty means no quantity. */
const quantity = z.string().trim().max(LIMITS.quantity)

// Entities

export const itemSchema = z.object({
  id: idSchema,
  name,
  quantity,
  checked: z.boolean(),
  /** Order among pending items, lowest first (RF-15). */
  position: z.number().int(),
  createdAt: dateSchema,
  updatedAt: dateSchema,
  checkedAt: dateSchema.nullable(),
})
export type Item = z.infer<typeof itemSchema>

/** Something bought before, kept to suggest it again (RF-20). */
export const productSchema = z.object({
  id: idSchema,
  name,
  /** Normalised name: lower case, no accents, single spaces. Unique. */
  key: z.string().min(1),
  lastQuantity: quantity,
  uses: z.number().int().nonnegative(),
  lastUsedAt: dateSchema,
})
export type Product = z.infer<typeof productSchema>

export const SCHEMA_VERSION = 1

export const dataSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  items: z.array(itemSchema),
  products: z.array(productSchema),
})
export type Data = z.infer<typeof dataSchema>

// API

/** Creates the item or replaces it whole: idempotent, so it can be retried. */
export const putItemSchema = z.object({
  name,
  quantity: quantity.default(''),
  checked: z.boolean().default(false),
  /** Omitted: at the end of the list. Given when undoing, to put it back in place. */
  position: z.number().int().optional(),
})
export type PutItem = z.input<typeof putItemSchema>

export const patchItemSchema = z.object({
  name: name.optional(),
  quantity: quantity.optional(),
  checked: z.boolean().optional(),
})
export type PatchItem = z.infer<typeof patchItemSchema>

export const clearSchema = z.object({
  ids: z.array(idSchema).max(LIMITS.idsPerRequest),
})
export type Clear = z.infer<typeof clearSchema>

/** The pending items in the order they should have (RF-15). */
export const orderSchema = z.object({
  ids: z.array(idSchema).max(LIMITS.idsPerRequest),
})
export type Order = z.infer<typeof orderSchema>

export const listSchema = z.object({
  items: z.array(itemSchema),
  products: z.array(productSchema),
  revision: z.string(),
})
export type List = z.infer<typeof listSchema>

export type Changes = { revision: string, changed: boolean }

export const ERROR_CODES = [
  'validation_failed',
  'not_found',
  'method_not_allowed',
  'unsupported_media_type',
  'origin_not_allowed',
  'internal_error',
] as const
export type ErrorCode = typeof ERROR_CODES[number]

export type Problem = {
  type: string
  status: number
  title: string
  code: ErrorCode
  detail: string
  [extra: string]: unknown
}

/**
 * Normalised form of a product name, to match it regardless of case, accents
 * and spacing: "  Café  con leche" and "cafe con LECHE" are the same product.
 */
export function productKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('es')
    .replace(/\s+/g, ' ')
    .trim()
}
