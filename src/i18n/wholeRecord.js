/**
 * Whole-record language fallback for language-keyed maps.
 *
 * A text is read in one language, whole: the language asked for when the map
 * has it, else the fallback language, else the first language it has. Values
 * are never mixed from several languages, and an empty value counts as absent.
 */

const isPresent = (value) => value !== undefined && value !== null && value !== ''

/**
 * One value of a language-keyed map (`{ en: 'Title', fr: 'Titre' }`) and the
 * language it was taken in: `language` when the map has a value there, else
 * `fallbackLanguage`, else the map's first non-empty value. `{ value:
 * undefined, language: null }` when the map has none.
 */
export function pickInLanguage(map, language, fallbackLanguage = 'en') {
  if (!map || typeof map !== 'object') return { value: undefined, language: null }
  for (const code of [language, fallbackLanguage]) {
    if (code != null && isPresent(map[code])) return { value: map[code], language: code }
  }
  const first = Object.keys(map).find((code) => isPresent(map[code]))
  return first === undefined ? { value: undefined, language: null } : { value: map[first], language: first }
}

/** The value `pickInLanguage` chooses, without its language. */
export function inLanguage(map, language, fallbackLanguage = 'en') {
  return pickInLanguage(map, language, fallbackLanguage).value
}
