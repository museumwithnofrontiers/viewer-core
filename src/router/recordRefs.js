import { useDataPackage } from '../composables/useDataPackage.js'
import { entityRef, loadEntities } from '../composables/useEntities.js'
import { resolveRecordLanguage } from '../composables/useRecordLanguage.js'
import { findByRef, indexByShortId, isUuid, recordRef, shortId, slugify } from './refs.js'

// A record route's references, read and written against the installed data
// package (ADR 009, B). A route names the params that are references and the
// entity each one names: `meta: { refs: { id: 'items' } }`, or
// `{ id: { entity: 'items', name: 'title' } }` when the record's name is in
// another translated field than `name` (then `title`).

const DEFAULT_NAME_FIELDS = ['name', 'title']

/** A route's `meta.refs` as `[param, { entity, fields }]` pairs. */
export function refSpecs(meta) {
  return Object.entries(meta?.refs ?? {}).map(([param, spec]) => {
    const entity = typeof spec === 'string' ? spec : spec?.entity
    const fields = typeof spec === 'object' && spec?.name ? [spec.name] : DEFAULT_NAME_FIELDS
    return [param, { entity, fields }]
  }).filter(([, spec]) => spec.entity)
}

const indexes = new Map() // entity → { records, index }

function indexOf(entity) {
  const records = entityRef(entity).value
  if (!records) return null
  let cached = indexes.get(entity)
  if (!cached || cached.records !== records) {
    cached = { records, index: indexByShortId(records), exact: new Map(records.map((record) => [String(record?.id), record])) }
    indexes.set(entity, cached)
  }
  return cached
}

/** The language a record's name is read in on a page in `language`. */
function nameLanguage(entity, record, language) {
  const { availableLanguages } = useDataPackage()
  const carried = Array.isArray(record?.languages) && record.languages.length > 0 ? record.languages : availableLanguages(entity)
  return resolveRecordLanguage(carried, language ?? 'en')
}

/** The record's name in `language` (its own fallback), from loaded translations or the record. */
export function recordName(entity, record, language, fields = DEFAULT_NAME_FIELDS) {
  if (!record) return ''
  const { trRecord } = useDataPackage()
  const { fields: row } = trRecord(entity, record.id, nameLanguage(entity, record, language))
  for (const field of fields) {
    const value = row?.[field] ?? record[field]
    if (typeof value === 'string' && value) return value
    if (value && typeof value === 'object') {
      const text = value[language] ?? value.en ?? Object.values(value).find((entry) => typeof entry === 'string' && entry)
      if (text) return text
    }
  }
  return ''
}

/** Loads the translations a record's name is read from on a page in `language`. */
export async function loadRecordName(entity, record, language) {
  if (!record) return
  const { loadTranslations } = useDataPackage()
  const code = nameLanguage(entity, record, language)
  await loadTranslations(entity, code)
  if (code !== 'en') await loadTranslations(entity, 'en')
}

/**
 * The record of `entity` a reference names (full UUID, short id, with or
 * without a slug), among the loaded records. Null when the entity is not
 * loaded or nothing matches.
 */
export function findRecord(entity, ref, { language, fields } = {}) {
  const loaded = indexOf(entity)
  if (!loaded) return null
  // An id that is no UUID (a theme's number) is its own reference.
  const exact = loaded.exact.get(String(ref))
  if (exact && !isUuid(exact.id)) return exact
  return findByRef(loaded.records, ref, {
    index: loaded.index,
    slugOf: (record) => slugify(recordName(entity, record, language, fields)),
  })
}

/** The full UUID a reference names in `entity`, or the reference itself when no loaded record matches. */
export function resolveRef(entity, ref) {
  return findRecord(entity, ref)?.id ?? (ref == null ? ref : String(ref))
}

/**
 * A record's canonical reference on a page in `language`: its slug and short
 * id, or its slug and full UUID when another record of the entity shares the
 * short id.
 */
export function canonicalRef(entity, record, language, fields) {
  const loaded = indexOf(entity)
  const shared = (loaded?.index.get(shortId(record.id))?.length ?? 1) > 1
  return recordRef(record.id, recordName(entity, record, language, fields), { full: shared })
}

/**
 * The canonical value of a reference param as far as what is loaded tells:
 * the record's canonical reference when its entity is loaded, the short id of
 * a full UUID otherwise, else the value as it is.
 */
export function canonicalParam(entity, value, language, fields) {
  if (value == null || value === '') return value
  const record = findRecord(entity, value, { language, fields })
  if (record && !isUuid(record.id)) return value
  if (record) return canonicalRef(entity, record, language, fields)
  return isUuid(String(value)) ? shortId(value) : value
}

/** Loads what a route's references need: their entities. */
export async function loadRefEntities(meta) {
  const names = [...new Set(refSpecs(meta).map(([, spec]) => spec.entity))]
  if (names.length > 0) await loadEntities(names)
}
