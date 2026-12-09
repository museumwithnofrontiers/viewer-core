import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { createMemoryHistory } from 'vue-router'
import { connectLanguageToRouter } from '../src/i18n/language.js'
import { createViewerRouter, routeRecordId } from '../src/router/index.js'

// ADR 009 (B): a record route finds its record by reference, and the address
// becomes the canonical one, in the address's language.
const ATAIFOR = '9fd48483-773e-56ef-a4ac-80ac9b4f89d0'
const Work = { props: ['id'], render: () => null }

async function open(start, { offered = ['en', 'fr', 'ar'] } = {}) {
  let received = null
  const router = createViewerRouter(
    {
      extraViews: [
        {
          path: '/work/:id',
          name: 'work',
          component: Work,
          props: (route) => {
            received = route.params.id
            return { id: route.params.id }
          },
          meta: { entities: ['works'], refs: { id: 'works' } },
        },
      ],
    },
    { history: createMemoryHistory() },
  )
  const locale = ref('en')
  connectLanguageToRouter({ locale, offered, router })
  router.languageHistory.inner.replace(start)
  await router.push(router.languageHistory.location)
  const props = () => {
    router.currentRoute.value.matched[0].props.default(router.currentRoute.value)
    return received
  }
  return { router, locale, address: () => router.languageHistory.inner.location, props }
}

beforeEach(() => localStorage.clear())

describe('a record route', () => {
  it('replaces a full UUID by the canonical reference', async () => {
    const { address, router } = await open(`/en/work/${ATAIFOR}`)
    expect(address()).toBe('/en/work/ataifor-bowl-9fd48483')
    expect(router.currentRoute.value.params.id).toBe('ataifor-bowl-9fd48483')
  })

  it('replaces no slug, or the wrong one', async () => {
    expect((await open('/en/work/9fd48483')).address()).toBe('/en/work/ataifor-bowl-9fd48483')
    expect((await open('/en/work/a-bowl-9fd48483')).address()).toBe('/en/work/ataifor-bowl-9fd48483')
  })

  it('gives the slug in the address\'s language, falling back as the record does', async () => {
    expect((await open('/fr/work/ataifor-bowl-9fd48483')).address()).toBe('/fr/work/ataifor-ecuelle-9fd48483')
    expect((await open('/ar/work/9fd48483')).address()).toBe(`/ar/work/${encodeURI('الطيفور-صحن-مقعر')}-9fd48483`)
  })

  it('hands the view the full UUID', async () => {
    const { props } = await open('/en/work/ataifor-bowl-9fd48483')
    expect(props()).toBe(ATAIFOR)
    expect(routeRecordId({ params: { id: 'x-9fd48483' }, meta: { refs: { id: 'works' } } })).toBe(ATAIFOR)
  })

  it('changes the slug with the language the visitor switches to', async () => {
    const { locale, address } = await open('/en/work/ataifor-bowl-9fd48483?page=2')
    locale.value = 'fr'
    await vi.waitFor(() => expect(address()).toBe('/fr/work/ataifor-ecuelle-9fd48483?page=2'))
  })

  it('writes the canonical reference into a link that names the full UUID', async () => {
    const { router } = await open('/en/work/9fd48483')
    expect(router.resolve({ name: 'work', params: { id: ATAIFOR } }).href).toBe('/en/work/ataifor-bowl-9fd48483')
    expect(router.resolve({ name: 'work', params: { id: 'a80ae3b6-0e85-5e1b-93e6-f4552c3eac51' } }).href).toBe('/en/work/ataifor-bowl-a80ae3b6')
  })

  it('carries the full UUID for two records that share a short id, and the slug chooses', async () => {
    const { address } = await open('/en/work/tiled-stove-5b0d2f8e')
    expect(address()).toBe('/en/work/tiled-stove-5b0d2f8e-9999-5f3e-9a1b-2c3d4e5f6a7b')
  })
})

describe('the filters', () => {
  const List = { render: () => null }
  async function list(start) {
    const router = createViewerRouter({ extraViews: [{ path: '/works', name: 'works', component: List }] }, { history: createMemoryHistory() })
    connectLanguageToRouter({ locale: ref('en'), offered: ['en'], router })
    router.languageHistory.inner.replace(start)
    await router.push(router.languageHistory.location)
    return () => router.languageHistory.inner.location
  }

  it('read an old name, and the address shows the new one', async () => {
    expect((await list('/en/works?begin=900&end=1000&page=2'))()).toBe('/en/works?page=2&from=900&to=1000')
    expect((await list('/en/works?start=900&searchlanguage=fr'))()).toBe('/en/works?from=900&searchlang=fr')
  })

  it('name a record by its short id', async () => {
    expect((await list(`/en/works?partner=7712e497-33e4-5529-91c3-47abff00f87c`))()).toBe('/en/works?partner=7712e497')
  })

  it('keep the full UUID where the site says so', async () => {
    const router = createViewerRouter({ queryRefs: { partner: null }, extraViews: [{ path: '/works', name: 'works', component: List }] }, { history: createMemoryHistory() })
    connectLanguageToRouter({ locale: ref('en'), offered: ['en'], router })
    await router.push('/works?partner=7712e497-33e4-5529-91c3-47abff00f87c')
    expect(router.currentRoute.value.query.partner).toBe('7712e497-33e4-5529-91c3-47abff00f87c')
  })

  it('keep the full UUID on a route that says so', async () => {
    const router = createViewerRouter({ extraViews: [{ path: '/database', name: 'database', component: List, meta: { queryRefs: { partner: null } } }] }, { history: createMemoryHistory() })
    connectLanguageToRouter({ locale: ref('en'), offered: ['en'], router })
    await router.push('/database?partner=7712e497-33e4-5529-91c3-47abff00f87c')
    expect(router.currentRoute.value.query.partner).toBe('7712e497-33e4-5529-91c3-47abff00f87c')
  })

  it('keep the language of an old address as the prefix', async () => {
    expect((await list('/works?lang=en&since=1200'))()).toBe('/en/works?from=1200')
  })
})

describe('the route table', () => {
  it('refuses a route whose first segment the language would take', () => {
    expect(() => createViewerRouter({ extraViews: [{ path: '/fr/x', name: 'x', component: Work }] })).toThrow(/language prefix/)
    expect(() => createViewerRouter({ legacyRoutes: [{ path: '/:any/x', resolve: () => null }] })).toThrow(/language prefix/)
  })
})
