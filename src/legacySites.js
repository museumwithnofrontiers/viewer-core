import { LEGACY_SITES, bareHost, legacyAddressRoute, legacyAddressTarget } from './legacyAddresses.js'
import { siblingSiteUrl } from './rights.js'

// Links to legacy MWNF sites that have a new one (inventory-app#2482): the
// table and the routes are `legacyAddresses.js`'s (no Vue, so an exporter can
// use them too); this module draws every link of a site through them.
export { LEGACY_SITES, legacyAddressRoute, legacyAddressTarget }

function fixAnchor(anchor) {
  const href = anchor.getAttribute('href')
  const next = toNewSite(href)
  if (next !== href) anchor.setAttribute('href', next)
}

function fixWithin(node) {
  if (node.nodeType !== 1) return
  if (node.matches('a[href]')) fixAnchor(node)
  for (const anchor of node.querySelectorAll('a[href]')) fixAnchor(anchor)
}

/**
 * Keeps every link under `root` on the new sites: each anchor drawn, or
 * given a new `href`, whose address is a legacy site's that has a new one
 * gets the new address. Components, Markdown and a site's own markup all
 * link through it, so no family has to repeat the rule. Its own change
 * fires once more and finds nothing to do. Returns the function that stops
 * it.
 */
export function watchNewSiteLinks(root) {
  if (!root || typeof MutationObserver === 'undefined') return () => {}
  fixWithin(root)
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === 'attributes') fixAnchor(record.target)
      else record.addedNodes.forEach(fixWithin)
    }
  })
  observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['href'] })
  return () => observer.disconnect()
}

/** An address as legacy stored a host (`ceramics.museumwnf.org`), with its scheme. */
export function withScheme(address) {
  return /^[a-z][a-z0-9+.-]*:/i.test(address) ? address : `https://${address}`
}

/**
 * `href` on the new site when it is a legacy MWNF address of a site that has
 * one, else `href` itself. Needs the site's declared origin (`site.origin`):
 * without it every link stays as it is.
 */
export function toNewSite(href) {
  if (typeof href !== 'string') return href
  const target = legacyAddressTarget(href)
  if (!target) return href
  return siblingSiteUrl(target.slug, target.route) ?? href
}

/**
 * Turns the page's own address into the route it names when it is one of
 * the site's legacy addresses: a site declares the legacy host it replaces
 * (`site.legacyHost`, e.g. `books.museumwnf.org`) and its address
 * (`site.origin`). Once that host points at the site, an old link such as
 * `/book/5/en` reaches the build's 404 page (`defineViewerConfig({
 * notFoundPage: true })`), which is the site itself: before the router
 * starts, the address becomes `<base>#/publication/<id>/en`. An address
 * that names nothing goes to the not-found page. Does nothing without
 * `legacyHost`, on the site's home, or when the address already has a
 * route. Returns the address it moved to, or null.
 */
export function openLegacyAddress(site, win = typeof window === 'undefined' ? undefined : window) {
  const host = site?.legacyHost
  if (!host || !win?.location || !win.history?.replaceState) return null
  const { pathname, search, hash } = win.location
  if (hash && hash !== '#' && hash !== '#/') return null
  let base = '/'
  try {
    base = new URL(site.origin).pathname.replace(/\/?$/, '/')
  } catch {
    // No origin: the site is served at the root.
  }
  if (!pathname.startsWith(base)) return null
  const rest = `/${pathname.slice(base.length)}`
  if (rest === '/' || rest === '/index.html' || rest === '/404.html') return null
  const route = legacyAddressRoute(`https://${bareHost(host)}${rest}${search}`) ?? rest
  const target = `${base}#${route}`
  win.history.replaceState(win.history.state, '', target)
  return target
}
