import { shallowRef } from 'vue'
import { buildAddress, LANGUAGE, NEW_SITES_PARENT, SITE_SLUG, trimSlashes } from './addressCore.js'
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

// A text's link to a page of this site (`[here](#/themes)`) is written in
// the language the visitor reads; one that names its language keeps it, one
// to another site is not touched. Without a router (`setAddressLanguage`
// never called) it is left as written. The language is a ref, so a text
// re-renders when the visitor switches.
setSiteLinkAddress((href) => {
  const address = parseSiteAddress(href)
  return address && !address.base && !address.lang ? localAddress({ path: address.path }) : null
})
