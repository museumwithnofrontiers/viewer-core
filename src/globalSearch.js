import { NEW_SITES_PARENT, siteAddress, siteSlug } from './addresses.js'
import { useSiteConfig } from './siteConfig.js'

// The global search (inventory-app M15, ADR 005): one search over every site's
// items, on a site of its own. A site opts in with `globalSearch` in its
// dataset.config.js, off by default:
//
//   globalSearch: true                                     // the default address
//   globalSearch: { url: 'https://example.org/search/' }   // another address
//   globalSearch: { site: true }                           // search this site's items first
//
// The link carries the text, this site's own slug as `source` and, with
// `site: true`, the same slug as `site`, so the search starts narrowed to this
// site's items (a visitor can widen it there): the default of legacy's own
// Database search (Baroque Art D2, S24). The language is the address's prefix
// (ADR 009). Nothing else: the search site accepts a slug only if it is in its
// list of sites, never an address, so no parameter can send a visitor
// elsewhere.

export { NEW_SITES_PARENT, siteSlug }

/** The search site's slug beside the others. */
export const GLOBAL_SEARCH_SLUG = 'search'

/** Where the search site is served, unless a site's config names another. */
export const GLOBAL_SEARCH_URL = `${NEW_SITES_PARENT}/${GLOBAL_SEARCH_SLUG}/`

const LANGUAGE = /^[a-z]{2}$/

function searchBase(setting) {
  if (setting === true) return GLOBAL_SEARCH_URL
  if (setting && typeof setting === 'object' && setting.url === undefined && setting.site === true) return GLOBAL_SEARCH_URL
  if (setting && typeof setting === 'object' && typeof setting.url === 'string') {
    let url
    try {
      url = new URL(setting.url)
    } catch {
      return null
    }
    if (url.protocol !== 'https:' || url.search || url.hash || url.username || url.password) return null
    return url.href.endsWith('/') ? url.href : `${url.href}/`
  }
  return null
}

/**
 * The address of the global search for `q` in `lang`, or null when the site
 * has not opted in. Built by the one address builder, from the configured
 * address and the escaped parameters.
 */
export function globalSearchUrl({ q = '', lang } = {}, config = useSiteConfig()) {
  const base = searchBase(config?.globalSearch)
  if (!base) return null
  const query = {}
  const text = String(q ?? '').trim()
  if (text) query.q = text
  const source = siteSlug(config)
  if (source) query.source = source
  if (source && config?.globalSearch?.site === true) query.site = source
  const language = lang === undefined ? undefined : LANGUAGE.test(String(lang)) ? String(lang) : null
  return siteAddress({ base, path: '/', query, lang: language }, config)
}

/** For a component: whether the site has opted in, and the link builder. */
export function useGlobalSearch() {
  const config = useSiteConfig()
  return {
    enabled: searchBase(config?.globalSearch) !== null,
    url: (q, lang) => globalSearchUrl({ q, lang }, config),
  }
}
