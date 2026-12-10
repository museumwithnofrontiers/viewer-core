import { renderPlain } from '../i18n/markdown.js'

// Readable record references (ADR 009, B): `<slug>-<short id>`, or the short
// id alone. Only the short id finds a record; the slug is how the address
// reads, computed by the site from the record's name in the page's language.
// Nothing here knows Vue, the router or a data package, so an exporter or a
// test can use it as it is.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const TRAILING_UUID = /(?:^|-)([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const TRAILING_SHORT = /(?:^|-)([0-9a-f]{8})$/i

/** The number of hexadecimal characters of the UUID a short id keeps. */
export const SHORT_ID_LENGTH = 8

/** The longest slug, cut at a word. */
export const SLUG_MAX_LENGTH = 60

/** Whether `value` is a full inventory UUID. */
export function isUuid(value) {
  return typeof value === 'string' && UUID.test(value)
}

/**
 * The last 8 hexadecimal characters of a UUID; any other id as it is. The
 * last, not the first: a record created in the inventory's panel has a
 * UUIDv7, whose first characters are its creation time, shared by every
 * record created in the same minute. The last ones are random in a v7 and
 * hash bits in the importer's v5, so they tell records apart in both.
 */
export function shortId(id) {
  const text = String(id ?? '')
  return isUuid(text) ? text.slice(-SHORT_ID_LENGTH).toLowerCase() : text
}

// Latin letters that do not decompose into a base letter and a mark.
const LATIN_LETTERS = {
  ß: 'ss', ẞ: 'ss', æ: 'ae', Æ: 'ae', œ: 'oe', Œ: 'oe', ø: 'o', Ø: 'o', đ: 'd', Đ: 'd', ð: 'd', Ð: 'd',
  ł: 'l', Ł: 'l', ı: 'i', þ: 'th', Þ: 'th', ħ: 'h', Ħ: 'h', ŋ: 'n', Ŋ: 'n', ſ: 's',
}
const LATIN = /\p{Script=Latin}/u
const MARK = /\p{M}/u
// Arabic vowel signs, the dagger alif and the tatweel: an address reads
// without them, as an Arabic text is usually written.
const ARABIC_SIGNS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/gu

/**
 * Latin letters folded to ASCII (a mark after a Latin letter goes, `é` →
 * `e`), Arabic vowel signs removed, every other script kept as it is.
 */
function fold(text) {
  let out = ''
  let previousLatin = false
  for (const char of text.normalize('NFD')) {
    if (MARK.test(char)) {
      if (!previousLatin) out += char
      continue
    }
    const latin = LATIN.test(char)
    out += latin ? (LATIN_LETTERS[char] ?? char) : char
    previousLatin = latin
  }
  return out.replace(ARABIC_SIGNS, '').normalize('NFC')
}

/**
 * The slug of a record's name: markdown removed, lower case, Latin folded to
 * ASCII, other scripts kept, every run of other characters one `-`, at most
 * 60 characters cut at a word. Empty when the name gives nothing.
 */
export function slugify(name) {
  if (name == null) return ''
  const plain = renderPlain(String(name))
  const words = fold(plain)
    .toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean)
  let slug = ''
  for (const word of words) {
    const next = slug ? `${slug}-${word}` : word
    if (next.length > SLUG_MAX_LENGTH) {
      // A first word longer than the limit is cut; any other ends the slug.
      if (!slug) slug = Array.from(word).slice(0, SLUG_MAX_LENGTH).join('')
      break
    }
    slug = next
  }
  return slug
}

/**
 * A record's reference: `<slug>-<short id>`, or the short id alone when the
 * name gives no slug. `full` keeps the whole UUID, for the records of an
 * entity that share a short id.
 */
export function recordRef(id, name, { full = false } = {}) {
  const key = full ? String(id ?? '').toLowerCase() : shortId(id)
  if (!key) return ''
  const slug = slugify(name)
  return slug ? `${slug}-${key}` : key
}

/**
 * What a reference names: `{ uuid }` when it carries a full UUID, `{ short }`
 * when it ends with a short id, with the `slug` before either. Null for
 * anything else.
 */
export function parseRef(ref) {
  const text = String(ref ?? '').trim().toLowerCase()
  if (!text) return null
  let match = TRAILING_UUID.exec(text)
  if (match) return { uuid: match[1], short: shortId(match[1]), slug: text.slice(0, match.index) }
  match = TRAILING_SHORT.exec(text)
  if (match) return { uuid: null, short: match[1], slug: text.slice(0, match.index) }
  return null
}

/**
 * The index of one entity's records by short id: `short → [records]`.
 */
export function indexByShortId(records) {
  const index = new Map()
  for (const record of records ?? []) {
    if (!isUuid(record?.id)) continue
    const key = shortId(record.id)
    const list = index.get(key)
    if (list) list.push(record)
    else index.set(key, [record])
  }
  return index
}

/**
 * The record a reference names among one entity's records: by its full UUID
 * when it carries one; by its short id when one record has it; by the short
 * id and the slug when two share it. `slugOf(record)` gives a record's slug
 * (only read in that last case). Null when nothing matches.
 */
export function findByRef(records, ref, { index = indexByShortId(records), slugOf } = {}) {
  const parsed = parseRef(ref)
  if (!parsed) return null
  const candidates = index.get(parsed.short) ?? []
  if (parsed.uuid) return candidates.find((record) => record.id.toLowerCase() === parsed.uuid) ?? null
  if (candidates.length === 1) return candidates[0]
  if (candidates.length > 1 && parsed.slug && slugOf) {
    const bySlug = candidates.filter((record) => slugOf(record) === parsed.slug)
    if (bySlug.length === 1) return bySlug[0]
  }
  return null
}

/**
 * The short ids that more than one record of an entity shares, with the
 * records: what the export refuses (B4).
 */
export function sharedShortIds(records) {
  return [...indexByShortId(records)].filter(([, list]) => list.length > 1)
}
