import { createRouter, createWebHashHistory } from 'vue-router'
import { loadEntities } from '../composables/useEntities.js'
import DetailView from '../views/DetailView.vue'
import HomeView from '../views/HomeView.vue'
import ListView from '../views/ListView.vue'
import NotFoundView from '../views/NotFoundView.vue'
import { createLanguageHistory, languageClash } from './languageHistory.js'
import { QUERY_ALIASES, QUERY_REFS, canonicalQuery } from './queryNames.js'
import { isUuid } from './refs.js'
import { canonicalParam, canonicalRef, findRecord, loadRecordName, loadRefEntities, refSpecs, resolveRef } from './recordRefs.js'

// The routing convention, applied to every website by the one router they
// share (ADR 009): hash history, with the language as the first segment of
// every address (`#/fr/item/…`), which the route table never sees; every
// route named; `/<section>` and `/<section>/<ref>`, a record named by its
// readable reference (`<slug>-<short id>`, `meta.refs`); filters and the page
// in the query, under one name each; the shapes of older addresses kept as
// redirect-only entries; a catch-all to one not-found view; scroll
// restoration owned here, not by a shell or a view.

/**
 * Where the page is after a navigation: where it was when the visitor comes
 * back through history; at the anchor when the URL names one; where it is
 * when only a filter of the same page changed; at the top otherwise —
 * including a change of `page`, which is a new page of results and is read
 * from the beginning, and including the language, which re-renders
 * everything.
 */
export function defaultScrollBehavior(to, from, savedPosition) {
  if (savedPosition) return savedPosition
  if (to.hash) return { el: to.hash, behavior: 'smooth' }
  if (
    from.name !== undefined &&
    to.name === from.name &&
    sameParams(to.params, from.params) &&
    String(to.query.page ?? '') === String(from.query.page ?? '')
  ) {
    return false
  }
  return { top: 0 }
}

function sameParams(a, b) {
  const keys = new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])
  for (const key of keys) {
    if (String(a?.[key] ?? '') !== String(b?.[key] ?? '')) return false
  }
  return true
}

/**
 * A legacy URL shape becomes a route that only ever redirects: `resolve`
 * receives the matched params (and the route) and answers the canonical
 * location — a name with params, or a path — or nothing, which is the
 * not-found page. It may be async, so a website can load the entity it maps
 * a legacy key through. A language the old address carries goes in the
 * location's query as `lang`; the router moves it into the address's prefix.
 */
function legacyRoute({ path, resolve, name }, index) {
  return {
    path,
    name: name ?? `legacy-${index}`,
    component: NotFoundView,
    meta: { legacy: true },
    async beforeEnter(to) {
      const target = await resolve(to.params, to)
      if (!target) {
        return { name: 'not-found', params: { pathMatch: to.path.slice(1).split('/') }, replace: true }
      }
      const location = typeof target === 'string' ? { path: target } : { ...target }
      return { ...location, replace: true }
    },
  }
}

/**
 * The three slots every website has — the home page, a list page, a record
 * page — and what renders them. The generic views are the defaults: a plain
 * list of entity names, a paginated list of records, a record's fields,
 * enough to look at a new dataset. A website names the real pages in
 * `config.views` (`{ home, list, detail }`), typically the composed views of
 * `@museumwnf/viewer-layout/views`, and the same route names then render
 * them: `home` for `/`, `<entity>-list` and `<entity>-detail` for every
 * entity `features.entities` publishes. A component a site registers on the
 * `home` name in `extraViews` still wins — the escape hatch stays open.
 */
export function resolveViews(config = {}) {
  return {
    home: HomeView,
    list: ListView,
    detail: DetailView,
    ...Object.fromEntries(Object.entries(config.views ?? {}).filter(([, view]) => view)),
  }
}

/**
 * A route whose params are references (`meta.refs`) hands its view the full
 * UUID: a `props` function receives the route with those params resolved,
 * and `props: true` passes them resolved. A view that reads the route itself
 * calls `routeRecordId`.
 */
function withResolvedProps(record) {
  const specs = refSpecs(record.meta)
  const children = record.children?.map(withResolvedProps)
  if (specs.length === 0) return children ? { ...record, children } : record
  const resolved = (route) => {
    const params = { ...route.params }
    for (const [param, spec] of specs) {
      if (params[param] != null && params[param] !== '') params[param] = resolveRef(spec.entity, params[param])
    }
    return { ...route, params }
  }
  let props = record.props
  if (typeof props === 'function') {
    const original = props
    props = (route) => original(resolved(route))
  } else if (props === true) {
    props = (route) => ({ ...resolved(route).params })
  }
  return { ...record, ...(props !== record.props ? { props } : {}), ...(children ? { children } : {}) }
}

/** The routes a site declares that would take a language code for a route segment. */
function assertNoLanguageClash(records) {
  for (const record of records) {
    const clash = languageClash(record.path)
    if (clash) {
      throw new Error(
        `Route "${record.path}" starts with "${clash}", which the language prefix would take (ADR 009). Give it another first segment.`,
      )
    }
  }
}

/**
 * The full UUID a route's reference param names (`param`, `id` by default),
 * through the entity its `meta.refs` gives; the param as it is when the route
 * declares no reference there or nothing matches.
 */
export function routeRecordId(route, param = 'id') {
  const value = route?.params?.[param]
  const spec = refSpecs(route?.meta).find(([name]) => name === param)?.[1]
  return spec ? resolveRef(spec.entity, value) : value
}

export function createViewerRouter(config = {}, { history: innerHistory } = {}) {
  const views = resolveViews(config)
  const routes = [{ path: '/', name: 'home', component: views.home }]

  for (const entity of config.features?.entities ?? []) {
    routes.push({
      path: `/${entity}`,
      name: `${entity}-list`,
      component: views.list,
      props: { entity },
    })
    routes.push({
      path: `/${entity}/:id`,
      name: `${entity}-detail`,
      component: views.detail,
      props: (route) => ({ entity, id: route.params.id }),
      meta: { refs: { id: entity } },
    })
  }

  for (const record of config.extraViews ?? []) {
    routes.push(record)
  }
  for (const record of config.routes ?? []) {
    routes.push(record)
  }
  const legacy = (config.legacyRoutes ?? []).map((entry, index) => legacyRoute(entry, index))
  assertNoLanguageClash([...routes, ...legacy])
  routes.push(...legacy)
  if (config.notFound !== false) {
    routes.push({
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: config.notFound ?? NotFoundView,
    })
  }

  const history = createLanguageHistory(innerHistory ?? createWebHashHistory())
  const router = createRouter({
    history,
    routes: routes.map(withResolvedProps),
    scrollBehavior: config.scrollBehavior ?? defaultScrollBehavior,
  })
  const language = () => history.language ?? 'en'

  // One name per filter, and a record named by its short id: an old address
  // is read, and replaced by the canonical one.
  const queryOptions = {
    aliases: { ...QUERY_ALIASES, ...(config.queryAliases ?? {}) },
    refs: { ...QUERY_REFS, ...(config.queryRefs ?? {}) },
  }
  router.beforeEach((to) => {
    if (to.meta?.legacy) return true
    const query = canonicalQuery(to.query, {
      aliases: { ...queryOptions.aliases, ...(to.meta?.queryAliases ?? {}) },
      // A route may keep a filter's full UUID (`meta.queryRefs: { partner: null }`):
      // the global database search, whose index filters on it.
      refs: { ...queryOptions.refs, ...(to.meta?.queryRefs ?? {}) },
    })
    return query ? { path: to.path, query, hash: to.hash } : true
  })

  // A route that names the entities it reads has them loaded before its view
  // exists, so the view never renders against records that are not there yet.
  // A record route then finds its record by reference: none is the not-found
  // page, and an address that is not the canonical one (another slug, no
  // slug, the full UUID, another language's slug) is replaced by it.
  router.beforeResolve(async (to) => {
    const names = [...new Set(to.matched.flatMap((record) => record.meta?.entities ?? []))]
    if (names.length > 0) await loadEntities(names)
    const specs = refSpecs(to.meta)
    if (specs.length === 0) return true
    await loadRefEntities(to.meta)
    const params = {}
    for (const [param, spec] of specs) {
      const value = to.params[param]
      if (value == null || value === '') continue
      const record = findRecord(spec.entity, value, { language: language(), fields: spec.fields })
      // No record: the view says so, as it does for any id it cannot find.
      if (!record || !isUuid(record.id)) continue
      await loadRecordName(spec.entity, record, language())
      const canonical = canonicalRef(spec.entity, record, language(), spec.fields)
      if (canonical !== value) params[param] = canonical
    }
    if (Object.keys(params).length === 0) return true
    return { name: to.name, params: { ...to.params, ...params }, query: to.query, hash: to.hash }
  })

  // Every link to a record route carries the record's reference, as far as
  // what is loaded tells: its slug and short id, or its short id alone.
  const resolve = router.resolve.bind(router)
  router.resolve = (raw, current) => {
    const target = resolve(raw, current)
    const specs = refSpecs(target.meta)
    if (specs.length === 0 || !target.name) return target
    let changed = false
    const params = { ...target.params }
    for (const [param, spec] of specs) {
      const value = params[param]
      if (value == null || value === '') continue
      const canonical = canonicalParam(spec.entity, value, language(), spec.fields)
      if (canonical !== value) {
        params[param] = canonical
        changed = true
      }
    }
    return changed ? resolve({ name: target.name, params, query: target.query, hash: target.hash }, current) : target
  }

  router.languageHistory = history
  return router
}
