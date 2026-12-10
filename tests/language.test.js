import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createLanguageHistory, languageClash, splitLanguage } from '../src/router/languageHistory.js'
import {
  applyDocumentLanguage,
  connectLanguageToRouter,
  isRtl,
  negotiateLanguage,
  readStoredLanguage,
  resolveInitialLanguage,
  storeLanguage, requestedLanguage } from '../src/i18n/language.js'

describe('negotiateLanguage', () => {
  const offered = ['en', 'fr', 'ar']

  it('prefers what the URL asks for', () => {
    expect(negotiateLanguage(offered, { requested: 'fr', stored: 'ar' })).toBe('fr')
  })

  it('then the visitor’s remembered choice', () => {
    expect(negotiateLanguage(offered, { stored: 'ar', preferred: ['fr'] })).toBe('ar')
  })

  it('then what the browser asks for, in its own order', () => {
    expect(negotiateLanguage(offered, { preferred: ['de', 'ar', 'fr'] })).toBe('ar')
  })

  it('matches a regional code against the language offered', () => {
    expect(negotiateLanguage(offered, { preferred: ['fr-CA'] })).toBe('fr')
  })

  it('falls back to English', () => {
    expect(negotiateLanguage(offered, { preferred: ['de'] })).toBe('en')
  })

  it('never selects a language the website does not offer', () => {
    expect(negotiateLanguage(['fr', 'ar'], { requested: 'de', stored: 'it' })).toBe('fr')
  })

  it('survives a website that declares nothing', () => {
    expect(negotiateLanguage([])).toBe('en')
  })

  it('reads a legacy code as its ISO language: an old ?lang=se or a remembered se', () => {
    const iso = ['en', 'sv', 'zh', 'sl']
    expect(negotiateLanguage(iso, { requested: 'se' })).toBe('sv')
    expect(negotiateLanguage(iso, { requested: 'ch' })).toBe('zh')
    expect(negotiateLanguage(iso, { requested: 'si' })).toBe('sl')
    expect(negotiateLanguage(iso, { stored: 'se', preferred: ['en'] })).toBe('sv')
    expect(negotiateLanguage(iso, { requested: 'SE' })).toBe('sv')
  })

  it('keeps a legacy code a website still offers as it is', () => {
    expect(negotiateLanguage(['en', 'se'], { requested: 'se' })).toBe('se')
    expect(negotiateLanguage(['en', 'se'], { requested: 'sv' })).toBe('en')
  })

  it('never turns a legacy code into a language the website does not offer', () => {
    expect(negotiateLanguage(['en', 'fr'], { requested: 'se' })).toBe('en')
  })
})

describe('text direction', () => {
  it('knows the right-to-left languages, region included', () => {
    expect(isRtl('ar')).toBe(true)
    expect(isRtl('ar-EG')).toBe(true)
    expect(isRtl('fr')).toBe(false)
  })

  it('sets lang and dir on the document', () => {
    applyDocumentLanguage('ar')
    expect(document.documentElement.getAttribute('lang')).toBe('ar')
    expect(document.documentElement.getAttribute('dir')).toBe('rtl')
    applyDocumentLanguage('en')
    expect(document.documentElement.getAttribute('dir')).toBe('ltr')
  })
})

describe('the remembered choice', () => {
  beforeEach(() => localStorage.clear())

  it('survives a round trip', () => {
    storeLanguage('fr')
    expect(readStoredLanguage()).toBe('fr')
  })

  it('reads as nothing when storage is unavailable', () => {
    const storage = globalThis.localStorage
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('blocked')
      },
    })
    expect(readStoredLanguage()).toBe(null)
    expect(() => storeLanguage('fr')).not.toThrow()
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage })
  })
})

describe('the language in the URL (ADR 009, D)', () => {
  beforeEach(() => localStorage.clear())

  const Page = { render: () => null }

  // A website's router on a memory history, opened on `start`. `/slow`
  // loads its page only when the test lets it, so a navigation can be caught
  // under way.
  async function connect({ start = '/a', offered = ['en', 'fr', 'de'] } = {}) {
    let release
    const loading = new Promise((resolve) => (release = () => resolve(Page)))
    const history = createLanguageHistory(createMemoryHistory())
    const router = createRouter({
      history,
      routes: [
        { path: '/', component: Page },
        { path: '/a', component: Page },
        { path: '/b', component: Page },
        { path: '/slow', component: () => loading },
      ],
    })
    // As createViewer: the first language is the stored or negotiated one.
    const locale = ref(resolveInitialLanguage(offered))
    connectLanguageToRouter({ locale, offered, router })
    // The address the visitor arrives on.
    history.inner.replace(start)
    await router.push(history.location)
    return { router, locale, release, address: () => history.inner.location }
  }

  it('is added to the first page as its first segment', async () => {
    const { router, address } = await connect()
    expect(address()).toBe('/en/a')
    expect(router.currentRoute.value.fullPath).toBe('/a')
  })

  it('opens the site in the language the visitor chose before', async () => {
    storeLanguage('fr')
    const { address, locale } = await connect({ start: '/' })
    expect(address()).toBe('/fr/')
    expect(locale.value).toBe('fr')
  })

  it('opens a single-language site on /en/', async () => {
    const { address } = await connect({ start: '/', offered: ['en'] })
    expect(address()).toBe('/en/')
  })

  it('reads the language of the address', async () => {
    const { router, locale, address } = await connect({ start: '/fr/b' })
    expect(router.currentRoute.value.path).toBe('/b')
    expect(locale.value).toBe('fr')
    expect(address()).toBe('/fr/b')
  })

  it('negotiates a language the site does not offer, and replaces it', async () => {
    const { router, address } = await connect({ start: '/it/b' })
    expect(router.currentRoute.value.path).toBe('/b')
    expect(address()).toBe('/en/b')
    // What the address asked for stays readable.
    expect(requestedLanguage(router)).toBe('it')
  })

  it('follows the visitor switching language, keeping the rest of the address', async () => {
    const { router, locale, address } = await connect({ start: '/fr/b?page=2' })
    locale.value = 'de'
    await vi.waitFor(() => expect(address()).toBe('/de/b?page=2'))
    expect(router.currentRoute.value.fullPath).toBe('/b?page=2')
  })

  it('moves an old ?lang= into the prefix', async () => {
    const { router, locale, address } = await connect()
    await router.push('/b?lang=fr&page=3')
    await vi.waitFor(() => expect(address()).toBe('/fr/b?page=3'))
    expect(router.currentRoute.value.query.lang).toBeUndefined()
    expect(locale.value).toBe('fr')
  })

  it('keeps a language the visitor switches to while a page loads', async () => {
    const { locale, release, router, address } = await connect()
    const arriving = router.push('/slow')
    await new Promise((resolve) => setTimeout(resolve))
    locale.value = 'de'
    await new Promise((resolve) => setTimeout(resolve))
    release()
    await arriving
    await vi.waitFor(() => expect(address()).toBe('/de/slow'))
  })

  it('writes the prefix into every link', async () => {
    const { router } = await connect({ start: '/fr/a' })
    expect(router.resolve('/b').href).toBe('/fr/b')
  })
})

describe('the language prefix and the route table', () => {
  it('splits an address into its language and its route', () => {
    expect(splitLanguage('/fr/item/x?page=2')).toEqual({ language: 'fr', path: '/item/x?page=2' })
    expect(splitLanguage('/fr')).toEqual({ language: 'fr', path: '/' })
    expect(splitLanguage('/fr?q=1')).toEqual({ language: 'fr', path: '/?q=1' })
    expect(splitLanguage('/book/5/en')).toEqual({ language: null, path: '/book/5/en' })
  })

  it('refuses a route that could be taken for a language: two letters or a parameter first', () => {
    expect(languageClash('/fr/thing')).toBe('fr')
    expect(languageClash('/:id')).toBe(':id')
    expect(languageClash('/book/:number/:language?')).toBeNull()
    expect(languageClash('/:pathMatch(.*)*')).toBeNull()
    expect(languageClash('/')).toBeNull()
  })
})
