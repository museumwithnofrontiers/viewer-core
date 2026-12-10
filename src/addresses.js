import { shallowRef } from 'vue'
import { buildAddress, LANGUAGE, NEW_SITES_PARENT, SITE_SLUG, trimSlashes } from './addressCore.js'
import { isUuid, shortId } from './router/refs.js'
import { setSiteLinkAddress } from './i18n/markdown.js'
import { useSiteConfig } from './siteConfig.js'

export { NEW_SITES_PARENT, SITE_SLUG, buildAddress }

// One builder for every address of every site (ADR 009). A site's address is
// `<site base>/#/<lang><route>`: the base comes from the site's declared
// origin and NEW_SITES_PARENT, the language from the visitor. The hosting move
// (real paths, one host scheme: options C and E, #3065) changes this module,
// not the sites. No site, viewer-layout or tool writes a `#/` address by hand:
// `findHandBuiltAddresses` (`@museumwnf/viewer-core/testing`) fails on one.

// The language the visitor reads this site in: `connectLanguageToRouter`
// sets it, so an address built outside a component carries it too. A ref, so
// a computed address follows the visitor switching language.
const currentLanguage = shallowRef(null)

/** Sets the language addresses carry when a caller names none. */
export function setAddressLanguage(code) {
  currentLanguage.value = LANGUAGE.test(String(code ?? '')) ? String(code) : null
}

/** The language addresses carry when a caller names none. */
export function addressLanguage() {
  return currentLanguage.value
}

/** This site's declared origin, without trailing slashes; '' when it declares none. */
export function siteOrigin(config = useSiteConfig()) {
  return trimSlashes(config?.site?.origin ?? '')
}

/** This site's slug: `site.slug` when declared, else the last segment of `site.origin`. Null without one. */
export function siteSlug(config = useSiteConfig()) {
  const declared = config?.site?.slug
  if (typeof declared === 'string') return SITE_SLUG.test(declared) ? declared : null
  const origin = siteOrigin(config)
  const last = origin.slice(origin.lastIndexOf('/') + 1)
  return SITE_SLUG.test(last) ? last : null
}

/**
 * The base address of a site: this one's origin when `slug` is omitted or is
 * its own; else the sibling `slug` beside it (every site is served one path
 * segment under a common parent: this site's, or NEW_SITES_PARENT when it
 * declares no origin). Null for a slug that is not one, or for this site
 * when it declares no origin. No trailing slash.
 */
export function siteBase(slug, config = useSiteConfig()) {
  const origin = siteOrigin(config)
  if (slug == null || slug === siteSlug(config)) return origin || null
  if (!SITE_SLUG.test(String(slug))) return null
  const parent = origin && origin.includes('/', origin.indexOf('//') + 2) ? origin.slice(0, origin.lastIndexOf('/')) : NEW_SITES_PARENT
  return `${parent}/${slug}`
}

/**
 * The address of a route on a site:
 *
 *   siteAddress({ path: '/item/ataifor-bowl-9fd48483' })               // this site
 *   siteAddress({ site: 'galleries', path: '/galleries' })             // another, by slug
 *   siteAddress({ site: 'search', path: '/', query: { q: 'bowl' } })
 *
 * `path` is the route (a query in it is kept); `query` adds parameters;
 * `lang` is the language prefix, the visitor's language by default
 * (`setAddressLanguage`), none with `lang: null`: the target site then
 * negotiates. A `lang` in the path's or the given query becomes the prefix
 * when no `lang` is given. `base` replaces the site's base (a configured
 * address of the global search). Null when the site has no base.
 */
export function siteAddress({ site, path = '/', query, lang, base } = {}, config = useSiteConfig()) {
  const root = base != null ? trimSlashes(base) : siteBase(site, config)
  if (!root) return null
  return buildAddress({ base: root, path, query, lang: lang === undefined ? undefined : lang, fallbackLang: currentLanguage.value })
}

/**
 * The address of a route on this site relative to the page, `#/<lang><route>`:
 * for a plain `href` inside the site, whether or not it declares an origin.
 * In a computed it follows the visitor's language. A component with a router
 * gives a `RouterLink` its route instead.
 */
export function localAddress({ path = '/', query, lang } = {}) {
  const address = buildAddress({ base: 'local', path, query, lang, fallbackLang: currentLanguage.value })
  return address.slice(address.indexOf('#'))
}

/**
 * Splits an address of one of the sites into its base, language and route:
 * `{ base, lang, path }`, or null when it is not a `#/` address.
 */
export function parseSiteAddress(address) {
  const text = String(address ?? '')
  const at = text.indexOf('#/')
  if (at < 0) return null
  const base = trimSlashes(text.slice(0, at))
  const route = text.slice(at + 1)
  const match = /^\/([a-z]{2})(?=[/?#]|$)/.exec(route)
  const rest = match ? route.slice(3) || '/' : route
  return { base, lang: match ? match[1] : null, path: rest.startsWith('/') ? rest : `/${rest}` }
}

// Whether `base` (an address's part before `#`) is one of the sites: this
// one, or a site served one segment under NEW_SITES_PARENT or under this
// site's own parent. Empty is this site, relative to the page.
function isSitesBase(base, config) {
  const root = trimSlashes(String(base ?? '').replace(/\/index\.html$/, ''))
  if (!root) return true
  const origin = siteOrigin(config)
  if (origin && root === origin) return true
  const parents = [NEW_SITES_PARENT]
  if (origin && origin.includes('/', origin.indexOf('//') + 2)) parents.push(origin.slice(0, origin.lastIndexOf('/')))
  return parents.some((parent) => root.startsWith(`${parent}/`) && SITE_SLUG.test(root.slice(parent.length + 1)))
}

/**
 * A link to a page of one of the sites, as ADR 009 writes it: the visitor's
 * language as its first segment when it names none (an old `?lang=` becomes it), and a
 * record named by its short id where the route names it by its full UUID
 * (`/item/<uuid>` → `/item/<short id>`). The link to a site's bare address
 * gets the language too. The query and the rest are left as written; so is
 * any other link (another host, `mailto:`, an anchor in the page), and the
 * language when none is known (`setAddressLanguage` never called).
 *
 * For the links a site does not build itself: a data package's `url`s and
 * `item_url`s, a text's links, a configuration's. In a computed or a
 * template it follows the visitor's language.
 *
 *   siteLink('https://museumwithnofrontiers.github.io/carpets/#/item/5759d9cd-8272-5ef6-8d47-591a7af392bc')
 *   // → 'https://museumwithnofrontiers.github.io/carpets/#/fr/item/7af392bc'
 */
export function siteLink(href, { lang = currentLanguage.value } = {}, config = useSiteConfig()) {
  if (typeof href !== 'string') return href
  const at = href.indexOf('#/')
  if (at < 0 || !isSitesBase(href.slice(0, at), config)) return href
  const route = href.slice(at + 1)
  const end = route.search(/[?#]/)
  const path = end < 0 ? route : route.slice(0, end)
  const rest = end < 0 ? '' : route.slice(end)
  const shortened = path
    .split('/')
    .map((segment) => (isUuid(segment) ? shortId(segment) : segment))
    .join('/')
  if (/^\/[a-z]{2}(?=\/|$)/.test(shortened)) return `${href.slice(0, at)}#${shortened}${rest}`
  // An old `?lang=xx` becomes the prefix (ADR 009, D 4); the rest of the query stays as written.
  const hashAt = rest.indexOf('#')
  const search = hashAt < 0 ? rest : rest.slice(0, hashAt)
  const params = search.replace(/^\?/, '').split('&').filter(Boolean)
  const asked = params.map((p) => /^lang=([a-z]{2})$/i.exec(p)?.[1]?.toLowerCase()).find(Boolean)
  const kept = asked ? params.filter((p) => !/^lang=/i.test(p)) : params
  const wanted = asked ?? lang
  const prefix = LANGUAGE.test(String(wanted ?? '')) ? `/${wanted}` : ''
  const query = kept.length ? `?${kept.join('&')}` : ''
  return `${href.slice(0, at)}#${prefix}${shortened}${query}${hashAt < 0 ? '' : rest.slice(hashAt)}`
}

// A text's link to a page of one of the sites (`[here](#/themes)`, or a
// sibling's full address) is written in the language the visitor reads, its
// record by short id (siteLink); one that names its language keeps it.
// Without a router (`setAddressLanguage` never called) only a full UUID is
// shortened. The language is a ref, so a text re-renders when the visitor
// switches.
setSiteLinkAddress((href) => {
  const next = siteLink(href)
  return next !== href ? next : null
})
