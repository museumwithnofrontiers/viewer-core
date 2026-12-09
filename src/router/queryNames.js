import { entityRef } from '../composables/useEntities.js'
import { isUuid, shortId } from './refs.js'

// One name per filter across the estate (ADR 009, A): an old name is read,
// and the router replaces the address with the new one. A filter that names
// a record carries its short id (B): a full UUID is read, and shortened.

/**
 * The old filter names every site reads: old name → new name. A site adds
 * its own, or overrides one, with `queryAliases` in its config; a value may
 * be a function of the parameter's value that answers the new name, or null
 * to keep it (the search site's `from` is a date bound, or the old name of
 * `source` when it holds a site's slug).
 */
export const QUERY_ALIASES = Object.freeze({
  begin: 'from',
  start: 'from',
  since: 'from',
  end: 'to',
  until: 'to',
  searchlanguage: 'searchlang',
})

/**
 * The filters that name a record, and the entities they may name, in the
 * order they are looked in. A site's `queryRefs` adds one, or sets one to
 * null to keep its full UUID.
 */
export const QUERY_REFS = Object.freeze({
  partner: ['partners'],
  dynasty: ['dynasties'],
  exhibition: ['collections', 'exhibitions'],
  theme: ['collections', 'themes'],
  chapter: ['collections'],
  tags: ['tags'],
})

function rename(aliases, key, value) {
  const alias = aliases[key]
  if (typeof alias === 'function') return alias(Array.isArray(value) ? value[0] : value) ?? key
  return alias ?? key
}

function shorten(value) {
  if (Array.isArray(value)) return value.map(shorten)
  return typeof value === 'string' && isUuid(value) ? shortId(value) : value
}

/**
 * The query with the old names renamed and the records named by short id;
 * null when nothing changes. A new name already in the query wins over an
 * old one.
 */
export function canonicalQuery(query, { aliases = QUERY_ALIASES, refs = QUERY_REFS } = {}) {
  const out = {}
  let changed = false
  const renamed = []
  for (const [key, value] of Object.entries(query ?? {})) {
    const target = rename(aliases, key, value)
    if (target !== key) {
      renamed.push([target, value])
      changed = true
    } else {
      out[key] = value
    }
  }
  for (const [key, value] of renamed) {
    if (!(key in out)) out[key] = value
  }
  for (const [key, entities] of Object.entries(refs)) {
    // A site sets a filter to null to keep the full UUID (the global search,
    // whose index filters on it).
    if (!entities || !(key in out)) continue
    const short = shorten(out[key])
    if (JSON.stringify(short) !== JSON.stringify(out[key])) {
      out[key] = short
      changed = true
    }
  }
  return changed ? out : null
}

/**
 * The full UUID a filter value names: a full UUID as it is; a short id
 * through the loaded records of the entities `key` may name (QUERY_REFS,
 * or `entities`). The value as it is when no loaded record has it.
 */
export function resolveQueryRef(key, value, entities = QUERY_REFS[key] ?? []) {
  if (Array.isArray(value)) return value.map((entry) => resolveQueryRef(key, entry, entities))
  const text = String(value ?? '')
  if (!/^[0-9a-f]{8}$/i.test(text)) return value
  const short = text.toLowerCase()
  for (const entity of entities) {
    const found = (entityRef(entity).value ?? []).filter((record) => isUuid(record?.id) && record.id.toLowerCase().startsWith(short))
    if (found.length === 1) return found[0].id
  }
  return value
}

/** A filter value as the address writes it: a record's short id, anything else as it is. */
export function queryValue(value) {
  return shorten(value)
}
