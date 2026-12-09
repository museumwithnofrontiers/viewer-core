// The shape of an address on one of the sites (ADR 009), with no Vue behind
// it, so an exporter can build one too (`@museumwnf/viewer-core/legacy-addresses`).

/** Where the new sites are served, each under its slug (as the exporters' default origin). */
export const NEW_SITES_PARENT = 'https://museumwithnofrontiers.github.io'

/** A site's slug: lowercase words joined by single hyphens, as the exporters' instance files. */
export const SITE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/

export const LANGUAGE = /^[a-z]{2}$/

export function trimSlashes(text) {
  let out = String(text ?? '')
  while (out.endsWith('/')) out = out.slice(0, -1)
  return out
}

function splitPath(path) {
  const text = String(path ?? '') || '/'
  const hashAt = text.indexOf('#')
  const withoutHash = hashAt >= 0 ? text.slice(0, hashAt) : text
  const hash = hashAt >= 0 ? text.slice(hashAt) : ''
  const queryAt = withoutHash.indexOf('?')
  const pathname = queryAt >= 0 ? withoutHash.slice(0, queryAt) : withoutHash
  const search = queryAt >= 0 ? withoutHash.slice(queryAt + 1) : ''
  return { pathname: pathname.startsWith('/') ? pathname : `/${pathname}`, search: new URLSearchParams(search), hash }
}

/**
 * `<base>/#/<lang><path>?<query>`: `path` is the route (a query in it is
 * kept), `query` adds parameters, `lang` is the prefix (none with
 * `lang: null`; `fallbackLang` when it is undefined and the route's query
 * carries no `lang`). A `lang` in the query becomes the prefix.
 */
export function buildAddress({ base, path = '/', query, lang, fallbackLang = null }) {
  const root = trimSlashes(base)
  const { pathname, search, hash } = splitPath(path)
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value == null || value === '') continue
    for (const entry of Array.isArray(value) ? value : [value]) search.append(key, String(entry))
  }
  const fromQuery = search.get('lang')
  search.delete('lang')
  const wanted = lang === undefined ? (fromQuery?.toLowerCase() ?? fallbackLang) : lang
  const prefix = LANGUAGE.test(String(wanted ?? '')) ? `/${wanted}` : ''
  const qs = search.toString()
  return `${root}/#${prefix}${pathname}${qs ? `?${qs}` : ''}${hash}`
}
