import { siteAddress, siteSlug } from './addresses.js'
import { useSiteConfig } from './siteConfig.js'

// My Collection (inventory-app #2427): a site of its own where a visitor
// keeps collections of items in their browser; nothing reaches MWNF. Its
// address is built by the one address builder, beside the other sites.
//
// A site opts in with `features: { myCollection: true }` in its
// dataset.config.js, off by default. Its item sheets then link to
//
//   <my collection>#/<lang>/add?site=<this site's slug>&id=<inventory uuid>
//
// in a new tab. The link carries the reference and nothing else: no title,
// description or picture. It keeps the full UUID: it is a command, not a
// record's address (ADR 009). My Collection looks the id up in its own copy
// of the search package, refuses an unknown id or site, and saves only when
// the visitor clicks Save.

/** My Collection's slug beside the other sites. */
export const MY_COLLECTION_SLUG = 'my-collection'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/
const LANGUAGE = /^[a-z]{2}$/

/**
 * The address that adds `record` (a record with an `id`, or the id itself)
 * to My Collection from the site `site` in `lang`; null when the id is not an
 * inventory UUID, the slug not a slug or the language not a two-letter code.
 */
export function myCollectionAddUrl(record, site, lang) {
  const id = String((typeof record === 'object' && record !== null ? record.id : record) ?? '').toLowerCase()
  if (!UUID.test(id) || !SLUG.test(String(site ?? '')) || !LANGUAGE.test(String(lang ?? ''))) return null
  return siteAddress({ site: MY_COLLECTION_SLUG, path: '/add', query: { site: String(site), id }, lang: String(lang) }, {})
}

/** Whether a site's config has turned My Collection on (`features.myCollection: true`). */
export function myCollectionEnabled(config = useSiteConfig()) {
  return config?.features?.myCollection === true
}

/** For a component: whether the site has opted in, its address in `lang`, and the add link for a record in a language. */
export function useMyCollection() {
  const config = useSiteConfig()
  const enabled = myCollectionEnabled(config)
  const site = siteSlug(config)
  return {
    enabled,
    url: siteAddress({ site: MY_COLLECTION_SLUG, path: '/' }, config),
    home: (lang) => siteAddress({ site: MY_COLLECTION_SLUG, path: '/', lang }, config),
    addUrl: (record, lang) => (enabled ? myCollectionAddUrl(record, site, lang) : null),
  }
}
