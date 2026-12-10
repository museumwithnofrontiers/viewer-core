import { watch } from 'vue'
import { START_LOCATION } from 'vue-router'
import { setAddressLanguage } from '../addresses.js'
import { LEGACY_LANGUAGE_CODES } from './legacyLanguageCodes.js'

// Which language a visitor gets, decided once, in one place.
//
// Before this, a website opened at `languages[0]` and stayed there: no
// negotiation, no memory between visits, nothing in the URL, and no `lang` or
// `dir` on the document — so a right-to-left language rendered left to right.

const STORAGE_KEY = 'mwnf.language'

export const RTL_LANGUAGES = new Set([
  'ar', 'arc', 'ckb', 'dv', 'fa', 'he', 'ku', 'ps', 'sd', 'ug', 'ur', 'yi',
])

export function isRtl(code) {
  return RTL_LANGUAGES.has(String(code ?? '').toLowerCase().split('-')[0])
}

export { LEGACY_LANGUAGE_CODES }

/**
 * The URL first, then the visitor's own earlier choice, then what their
 * browser asks for, then English. A language that is not offered is ignored at
 * every step, so nothing here can select a language the website does not have.
 * A legacy code (LEGACY_LANGUAGE_CODES) matches its ISO language when the
 * website does not offer the legacy code itself.
 */
export function negotiateLanguage(offered, { requested, stored, preferred = [] } = {}) {
  const list = offered?.length ? offered : ['en']
  const match = (code) => {
    if (!code) return undefined
    const wanted = String(code).toLowerCase()
    const found = (code) =>
      list.find((candidate) => candidate.toLowerCase() === code) ??
      list.find((candidate) => candidate.toLowerCase().split('-')[0] === code.split('-')[0])
    const iso = LEGACY_LANGUAGE_CODES[wanted.split('-')[0]]
    return found(wanted) ?? (iso ? found(iso) : undefined)
  }
  return (
    match(requested) ??
    match(stored) ??
    preferred.map(match).find(Boolean) ??
    match('en') ??
    list[0]
  )
}

export function readStoredLanguage() {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null
  } catch {
    // A browser refusing storage is not a reason to fail to render a page.
    return null
  }
}

export function storeLanguage(code) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, code)
  } catch {
    /* see readStoredLanguage */
  }
}

export function applyDocumentLanguage(code) {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('lang', code)
  document.documentElement.setAttribute('dir', isRtl(code) ? 'rtl' : 'ltr')
}

function browserLanguages() {
  if (typeof navigator === 'undefined') return []
  return navigator.languages ?? (navigator.language ? [navigator.language] : [])
}

/**
 * The language to start in, before the router has resolved a route. The URL is
 * deliberately not read here — the router owns it, and reading it twice is how
 * the two disagree.
 */
export function resolveInitialLanguage(offered) {
  return negotiateLanguage(offered, {
    stored: readStoredLanguage(),
    preferred: browserLanguages(),
  })
}

/**
 * The URL is the source of truth for the language (ADR 009, D): every
 * address starts with its two-letter code, `#/fr/item/…`, single-language
 * websites included, so a page can be linked, bookmarked and shared in the
 * language it was read in. The router's history (`createLanguageHistory`)
 * adds and removes the code, so no route, link or legacy shape carries it.
 *
 * An address without a code, or with one the website does not offer, is
 * negotiated (the visitor's stored choice, the browser's languages, the
 * website's base language) and replaced. An old `?lang=xx` becomes the
 * prefix. The switcher changes only the prefix, and a record's reference
 * follows the language.
 */
/**
 * The language code the address the visitor arrived on (or went back to)
 * asked for, before the website negotiated it against the languages it offers: My Collection's add link
 * names the item's language this way, which its interface may not offer.
 * Null before the first navigation or without the language history.
 */
export function requestedLanguage(router) {
  return router?.options?.history?.asked ?? null
}

export function connectLanguageToRouter({ locale, offered, router }) {
  const history = router.options.history
  if (typeof history?.rewrite !== 'function') {
    throw new Error('connectLanguageToRouter needs the router of createViewerRouter, whose history carries the language.')
  }

  // The navigation under way, from the guard until it lands. A change of
  // language while it is under way is written by `afterEach`; a navigation
  // of its own then would cancel the one the visitor asked for.
  let pending = null
  const settle = (to) => {
    if (pending === to) pending = null
  }

  router.beforeEach((to) => {
    pending = to
    const asked = Array.isArray(to.query.lang) ? to.query.lang[0] : to.query.lang
    // What an address asked for, before it is negotiated: a page whose
    // content has a language of its own reads it (`requestedLanguage`). Kept
    // until another address asks for another code (an old `?lang=`, the
    // address the visitor arrives on or goes back to): the website's own
    // navigations carry the negotiated one.
    const fromAddress = asked || (history.requested && history.requested !== history.language ? history.requested : null)
    if (fromAddress) history.asked = String(fromAddress).toLowerCase()
    const next = negotiateLanguage(offered, {
      // The address's own language before the first navigation and after
      // back or forward; the current one for a link inside the site.
      requested: asked || history.language || history.requested || undefined,
      stored: readStoredLanguage(),
      preferred: browserLanguages(),
    })
    history.language = next
    setAddressLanguage(next)
    if (locale.value !== next) locale.value = next
    if ('lang' in to.query) {
      const { lang, ...query } = to.query
      return { path: to.path, query, hash: to.hash, replace: true }
    }
    return true
  })

  router.afterEach((to, from, failure) => {
    settle(to)
    if (failure) return
    // The visitor switched language while this page loaded.
    if (history.language !== locale.value) {
      switchTo(locale.value)
      return
    }
    // Back or forward to an address whose code the website does not offer.
    history.rewrite()
  })
  router.onError((error, to) => settle(to))

  function switchTo(code) {
    history.language = code
    setAddressLanguage(code)
    history.rewrite()
    const current = router.currentRoute.value
    // Once more through the guards: a record's reference follows the language.
    router.replace({ path: current.path, query: current.query, hash: current.hash, force: true }).catch(() => {})
  }

  // A change of language from the switcher rewrites the address. Not while a
  // navigation is under way (see `pending`), and so not before the first one
  // has resolved: the router is then still at its start location, `/`, and a
  // navigation from there cancels the one the visitor arrived with.
  watch(
    locale,
    (code) => {
      applyDocumentLanguage(code)
      storeLanguage(code)
      const current = router.currentRoute.value
      if (!pending && current !== START_LOCATION && history.language !== code) switchTo(code)
    },
    { immediate: true }
  )
}
