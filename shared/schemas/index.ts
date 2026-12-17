import { z } from 'zod'

/**
 * Zod schemas are the single definition of every entity: types, client-side
 * validation and server-side validation all come from here.
 */

export const LIMITS = {
  name: 80,
  listName: 40,
  quantity: 99,
  idsPerRequest: 500,
} as const

export const idSchema = z.string().regex(/^[0-9A-HJKMNP-TV-Z]{26}$/, 'Invalid id')
export const dateSchema = z.iso.datetime()

const name = z.string().trim().min(1).max(LIMITS.name)
const listName = z.string().trim().min(1).max(LIMITS.listName)
/** How many to buy: a whole number, 1 by default (RF-16). */
const quantity = z.number().int().min(1).max(LIMITS.quantity)

// Entities

/** A shopping list, such as the supermarket or the chemist's (RF-40). */
export const shoppingListSchema = z.object({
  id: idSchema,
  name: listName,
  /** Order in the list selector, lowest first. */
  position: z.number().int(),
  createdAt: dateSchema,
})
export type ShoppingList = z.infer<typeof shoppingListSchema>

export const itemSchema = z.object({
  id: idSchema,
  listId: idSchema,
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
  /** Each list has its own suggestions (RF-20). */
  listId: idSchema,
  name,
  /** Normalised name: lower case, no accents, single spaces. Unique in its list. */
  key: z.string().min(1),
  uses: z.number().int().nonnegative(),
  lastUsedAt: dateSchema,
})
export type Product = z.infer<typeof productSchema>

export const SCHEMA_VERSION = 3

export const dataSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  /** Never empty: there is always at least one list (RF-43). */
  lists: z.array(shoppingListSchema).min(1),
  /** The list opened when the address names none (RF-44). Missing or gone: the first one. */
  defaultListId: idSchema.nullable().default(null),
  items: z.array(itemSchema),
  products: z.array(productSchema),
})
export type Data = z.infer<typeof dataSchema>

// API

/** Creates the item or replaces it whole: idempotent, so it can be retried. */
export const putItemSchema = z.object({
  /** Only used when creating: an item does not move between lists. */
  listId: idSchema,
  name,
  quantity: quantity.default(1),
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

/** The pending items of a list in the order they should have (RF-15). */
export const orderSchema = z.object({
  listId: idSchema,
  ids: z.array(idSchema).max(LIMITS.idsPerRequest),
})
export type Order = z.infer<typeof orderSchema>

/** Creates the list or renames it: idempotent, so it can be retried. */
export const putListSchema = z.object({
  name: listName,
})
export type PutList = z.infer<typeof putListSchema>

/** Marks the list opened when the address names none (RF-44). */
export const defaultListSchema = z.object({
  listId: idSchema,
})
export type DefaultList = z.infer<typeof defaultListSchema>

/** Everything the app shows, in one response. */
export const stateSchema = z.object({
  lists: z.array(shoppingListSchema),
  /** Always one of `lists`. */
  defaultListId: z.string(),
  items: z.array(itemSchema),
  products: z.array(productSchema),
  revision: z.string(),
})
export type State = z.infer<typeof stateSchema>

export type Changes = { revision: string, changed: boolean }

export const ERROR_CODES = [
  'validation_failed',
  'not_found',
  'list_not_found',
  'last_list',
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
