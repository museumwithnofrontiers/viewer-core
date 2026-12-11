# @museumwnf/viewer-core

Application engine for MWNF websites. A website repo is a thin shell: it provides a
`dataset.config.js`, its data package and its locale files — this package turns that
into a mounted Vue application (router, i18n, data access, shared views).

Stack: Vue 3, Vue Router (hash history), Vite, Vitest. Distributed as raw
ESM source; the website's Vite build compiles it.

Texts are handled here, without an i18n library: see [Texts](#texts). Nothing in
the platform depends on `vue-i18n` any more, and this package no longer asks for
it.

## Entry points and layers

Each entry point belongs to one layer of the platform's
[architecture reference](https://github.com/museumwithnofrontiers/inventory-app/issues/1510), which says what goes where across
all the packages:

| Entry | Layer | Holds |
| --- | --- | --- |
| `@museumwnf/viewer-core` | engine and data layer | the application factory, the router and the texts runtime; the **data layer** — how a site reads its data package ([records](#records-useentities-the-standard-way-a-website-reads-them), [a website's data composable](#a-websites-data-composable), [`useDataPackage`](#usedatapackage--data-access-the-only-allowed-way-to-read-the-data-package)); the engines of list pages, timelines and record pages; the view-model builders the blocks of `@museumwnf/viewer-layout` are fed with ([record pages](#record-pages), [collection trees](#collection-trees), [partners](#partners)) |
| `@museumwnf/viewer-core/dxa` | DXA family layer | the data composables of the gallery and the exhibition families ([below](#museumwnfviewer-coredxa)) |
| `@museumwnf/viewer-core/legacy-addresses` | legacy MWNF addresses | `LEGACY_SITES`, `legacyAddressTarget(href)` → `{ slug, route } | null` and `legacyAddressRoute(href)` → its route: where a legacy MWNF address lands on the new sites. No Vue, router or DOM, so an exporter imports it in plain Node and ships its links already on the new sites; `toNewSite(href)` names the new address of one (nothing rewrites a drawn link at run time since 4.0.0) |
| `@museumwnf/viewer-core/testing` | a website's tests | the shared smoke-test kit ([Testing a website](#testing-a-website)) |
| `@museumwnf/viewer-core/vite` | a website's build | `defineViewerConfig` |

The root is generic: every kind of website reads its data through it — the
standalone products, the scaffold of `website-template`, and the DXA
family's own composables. A composable only the galleries or the
exhibitions use belongs under `/dxa`, never in the root. The dependency runs
one way: the root, `/testing` and `/vite` never import from
`/dxa`, and `/dxa` builds only on what the root publishes. A
function that moves between entries keeps its old export as an alias until
the websites have moved; a major release then removes it.

## Install

Published to npmjs (`registry.npmjs.org`), publicly — no authentication needed
to install. (Versions up to 1.13.2, published as `@metanull/viewer-core`,
remain available on GitHub Packages, frozen; no new version is published
there.)

```bash
npm install @museumwnf/viewer-core vue vue-router
```

Required website-side Vite configuration (`vite.config.js`):

```js
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { defineViewerConfig } from '@museumwnf/viewer-core/vite'

export default defineConfig({
  ...defineViewerConfig({ dataPackage: '@museumwnf/<dataset>-data', plugins: [vue()] }),
})
```

A site whose data files are committed in its own repository rather than
installed from a package gives the folder instead, resolved against `root`
(default `process.cwd()`): `defineViewerConfig({ dataDir: 'data', plugins: [vue()] })`.
Exactly one of `dataPackage` and `dataDir` is given; anything else throws.

The `defineViewerConfig` helper returns a Vite config object with the shared settings all websites use:

| Setting | Value | Why |
| --- | --- | --- |
| `resolve.alias['@inventory-data']` | path to the installed `@museumwnf/<dataset>-data`, or to `dataDir` | `useDataPackage` reads all JSON (entities and `translations/`) through this alias |
| `optimizeDeps.exclude` | `['@museumwnf/viewer-core']` | the package ships `.vue` source; esbuild pre-bundling cannot parse it |
| plugin | supplied via `plugins` parameter | compiles the shipped `.vue` views |

## Usage

`main.js`, once its own CSS imports and locale glob are done (see
`createStandardViewer` below for exactly what a website still writes):

```js
import { createStandardViewer } from '@museumwnf/viewer-core'
import { catalogues } from '@museumwnf/viewer-i18n/gallery'
import config from './dataset.config.js'
import SiteShell from './SiteShell.vue'

const ownMessages = {}
for (const [path, module] of Object.entries(import.meta.glob('../locales/*.json', { eager: true }))) {
  ownMessages[path.split('/').pop().replace(/\.json$/, '')] = module.default
}

createStandardViewer(config, SiteShell, { dictionary: catalogues, ownMessages })
```

A website that wants the lower-level building block on its own — no shell
wiring, no message merge, caller mounts it — calls `createViewer()` directly:

```js
import { createViewer } from '@museumwnf/viewer-core'
import config from './dataset.config.js'
createViewer(config).mount('#app')
```

## API

### `createStandardViewer(config, siteClass, options)` → the mounted Vue app

The one-call form of the `main.js` pattern above: merges `options.dictionary`
(a `@museumwnf/viewer-i18n/{standalone|gallery|exhibition}` catalogue) with
`options.ownMessages` (a website's own texts, local wins — same rule as
[`mergeMessages`](#texts)), calls `createViewer()` with `siteClass` as the
shell (only when `config.shell` isn't already set — an existing
`dataset.config.js` that sets `shell` itself keeps working unchanged),
mounts the result at `options.el` (`'#app'` by default) and returns the
mounted app.

| Argument | Type | Required | Meaning |
| --- | --- | --- | --- |
| `config` | object | yes | the website's `dataset.config.js` object, exactly as passed to `createViewer` |
| `siteClass` | Vue component | no | the website's `SiteShell`; used as `config.shell` when `config.shell` is unset |
| `options.dictionary` | object | no | the family catalogue from `@museumwnf/viewer-i18n` |
| `options.ownMessages` | object | no | the website's own catalogue (e.g. from the `import.meta.glob` loop); overloads `dictionary`, local wins |
| `options.el` | string \| Element | no | mount target, defaults to `'#app'` |

Without `options.dictionary`, the merge step is skipped and `config.messages`
(or `options.ownMessages` on its own) is used as-is — a website that has
already merged its texts, or has none to merge, needs neither.

`viewer-core` does not import `@museumwnf/viewer-i18n` itself: its three
family dictionaries are separate subpath entry points precisely so a
website's bundle carries only the one it uses, and choosing between them at
runtime from a string would cost that tree-shaking (or force every consumer
to depend on the whole package). The website still imports its own family's
`catalogues` and passes it in.

What a website's `main.js` still writes, and why it cannot move here:

- its own CSS imports (`@museumwnf/viewer-layout/style.css`, theme and site
  stylesheets) — each is a static, site-relative specifier only the site's
  own module can write;
- the `import.meta.glob('../locales/*.json', { eager: true })` loop — a
  glob is resolved relative to the file that calls it, so from inside this
  package it would look for `locales/` next to viewer-core, not next to the
  website.

### `createViewer(config)` → Vue app (caller mounts it)

`config` is the website's `dataset.config.js` object:

| Key | Type | Required | Meaning |
| --- | --- | --- | --- |
| `datasetPackage` | string | no | name of the data package, e.g. `@museumwnf/<dataset>-data` (informational; nothing reads it, and a site using `dataDir` leaves it out) |
| `siteName` | string | yes | shown on the Home view |
| `languages` | string[] | no | the languages the website offers, from [`offeredLanguages()`](#which-languages-a-website-offers); defaults to the manifest's `languages` |
| `features.entities` | string[] | no | entity names getting list + detail routes (`/<entity>`, `/<entity>/:id`) |
| `views` | `{ home?, list?, detail? }` | no | the components that render the three slots — `/` and the routes `features.entities` publishes — in place of the generic views (see [Views](#views)) |
| `extraViews` | RouteRecord[] | no | website-specific routes appended to the router (see [Routing](#routing)) |
| `routes` | RouteRecord[] | no | raw vue-router records appended after `extraViews` |
| `legacyRoutes` | `[{ path, resolve }]` | no | legacy URL shapes, redirect-only (see [Routing](#routing)) |
| `notFound` | Vue component or `false` | no | the not-found view; `false` leaves the catch-all out |
| `scrollBehavior` | function | no | overrides the router's default scroll rule |
| `shell` | Vue component | no | page-shell component rendered around the active view (see below) |
| `navigation` | object | no | passed through untouched as props of the `shell` component |
| `messages` | `{ [lang]: { [key]: text } }` | no | the website's effective catalogue: the `@museumwnf/viewer-i18n` bundle it receives, merged with its own `locales/` files (see [Texts](#texts)) |
| `media` | `{ legacyHost }` | no | the host of the legacy media server, for [`mediaUrl()`](#the-declaration-outside-a-component) |
| `links` | object | no | the addresses a website links out to: `portal`, `galleries`, `myCollection`, `about`, `contact`, `legalNotice`, `credits`, `cookies` |
| `site.origin` | string | no | the absolute origin this build is deployed at, base path included when there is one (`https://metanull.github.io/islamicart`, no trailing slash) — declared once here rather than baked into the package, since the package cannot know where it will be served; read by [`sourceUrl()`](#the-declaration-outside-a-component) |
| `site.legacyHost` | string | no | the legacy host this site replaces (`books.museumwnf.org`): once that host points at the site, an old address on it (`/book/5/en`) opens the page it names (see [Old addresses](#old-addresses-at-the-domain-switch)); nothing without it |
| `site.slug` | string | no | the site's slug, as in the exporters' instance files; defaults to the last segment of `site.origin`. The global search's link sends it as `from` |
| `globalSearch` | `true` or `{ url?, site? }` | no | **off by default.** Turns on the link to the global search (inventory-app M15, ADR 005): `true` for its default address (`GLOBAL_SEARCH_URL`), `{ url }` for another https address; `site: true` (with or without `url`) also sends this site's slug as `site`, so the search starts narrowed to this site's items, legacy's Database default. viewer-layout's header then shows its search box. The parity check turns it on for the sites whose legacy had a similar feature |
| `features.myCollection` | boolean | no | **off by default.** `true` turns on My Collection (inventory-app #2427): viewer-layout's item sheets then link to `myCollectionAddUrl(record, siteSlug(), lang)` in a new tab, and its menus to `mwnfLinks.myCollection` |

`dataset.config.js` is the whole declaration of a website. Before it mounts,
a website reads nothing from its data package but `manifest.json`; it reads
no environment variable; it carries no address outside `links`, `media` and `site`.

### Page shell (`config.shell`)

When `config.shell` is set, the root component renders it around `<router-view/>`
instead of the bare view. The shell is any component honouring this contract:

- receives, via `v-bind`: `languages` (the resolved language list), every key of
  `config.navigation` (untouched), and `language` (the current locale, reactive);
- may emit `update:language` — `createViewer` sets the active language, after
  checking that the website offers it;
- renders its default slot as the page content (that slot is the active view).

`PageShell` from `@museumwnf/viewer-layout` honours this contract; a website enables
it entirely from `dataset.config.js`:

```js
import { PageShell } from '@museumwnf/viewer-layout'

export default {
  // …
  shell: PageShell,
  navigation: {
    headerTitle: 'My Museum',
    navLinks: [{ label: 'Home', href: '#/' }],
    footerText: '© My Museum',
  },
}
```

(Navigation links are plain `href`s — with the hash router, `#/things` navigates
without any router coupling in the layout.)

## Texts

A text is a key and a Markdown text. Nothing else: no placeholders, no
interpolation, no pluralisation, no HTML. A value produced at run time — a
number, a date, a count — is rendered by the component *next to* the text,
never inside it, which is what lets a text be translated freely.

Shared texts come from [`@museumwnf/viewer-i18n`](https://github.com/museumwithnofrontiers/viewer-i18n);
a website's own texts come from its `locales/<lang>.json`. The website merges
them and passes the result as `config.messages` — local wins, and that is the
only merge rule:

```js
import { createViewer, mergeMessages } from '@museumwnf/viewer-core'
import { catalogues } from '@museumwnf/viewer-i18n/gallery'
import config from './dataset.config.js'

const local = {}
for (const [path, module] of Object.entries(import.meta.glob('../locales/*.json', { eager: true }))) {
  local[path.split('/').pop().replace(/\.json$/, '')] = module.default
}

createViewer({ ...config, messages: mergeMessages(catalogues, local) }).mount('#app')
```

`createStandardViewer(config, siteClass, { dictionary, ownMessages })` (see
[above](#createstandardviewerconfig-siteclass-options--the-mounted-vue-app))
does exactly this merge, plus the shell wiring and the mount — a website
normally reaches for that instead of calling `mergeMessages` itself.

| Export | Use |
| --- | --- |
| `$t(key)` | in a template |
| `useI18n()` → `{ t, locale }` | in `<script setup>` |
| `useLocale()` | the active language, read-only |
| `<I18nText keypath tag="div">` | a text rendered as Markdown (block) |
| `<I18nTextInline keypath tag="span">` | the same, without the surrounding paragraph |
| `mergeMessages(...catalogues)` | the merge rule above |
| `negotiateLanguage`, `isRtl`, `LEGACY_LANGUAGE_CODES` | the language rules, for a website that needs them directly |
| `requestedLanguage(router)` | the code the address asked for before the website negotiated it: a page whose content has a language of its own (My Collection's add link) |
| `renderBlock(text, { breaks, glossary })`, `renderInline(text, { breaks, glossary })`, `renderPlain(text)` | the Markdown pipeline `I18nText`/`I18nTextInline` render through, for a website that needs it directly (a data-package field, not a text) |
| `md(text, { glossary, breaks = true })`, `mdInline(text, { glossary })`, `mdStrip(text)` | the same three, under the record-field convention: `''` for a missing text, line breaks kept by default (a text in the dictionary is prose; a record's field is typed with breaks on purpose) |

The three renderers are the only ones. `renderBlock` gives paragraphs,
`renderInline` a heading or a cell, `renderPlain` plain text for an `alt`,
a `title`, an option label or a sort key: an image becomes its alt text, a
break a space, raw HTML nothing. All three read the same parser and apply
the same escaping, so a website never imports `marked` and never writes a
rendering rule of its own — a field that renders wrongly is fixed in the
importer, where the data is made, not in the site. `md`/`mdInline`/`mdStrip`
are the same pipeline behind the one signature every site otherwise wrote
for itself (`md(text, glossary)` on some, `md(text, { glossary })` on
others) — a website reaches for these over `renderBlock`/`renderInline`/
`renderPlain` unless it specifically wants the pipeline's own `breaks: false`
default.

`renderBlock`/`renderInline`'s optional `glossary` — `[{ id, spelling }]`, one
entry per spelling of each of a record's glossary words in the active
language — highlights every occurrence as
`<span class="gloss-term" data-gid="…">`, case-insensitively, whole words
only, longest spelling winning when one contains another. It is a token the
parser produces, not HTML in the source: the escaping below still applies to
everything else in the text, code spans and link destinations are left alone,
and an empty or omitted `glossary` costs nothing extra.

A package that needs only the text runtime — `@museumwnf/viewer-layout` is the
one — imports it from `@museumwnf/viewer-core/i18n` instead of the package root.
Both resolve to the same module, so there is one set of texts in the
application; the subpath just leaves the router and the data package out of
that build.

`t(key)` returns the text in the active language, falls back to English, and
returns the key itself if neither has it. **Keys at call sites must be written
out in full**, never assembled — that is what lets CI verify that every text a
page asks for exists.

Attributes (`aria-label`, `placeholder`, `title`, `alt`) take `t()`, not the
components.

The scope of this is frozen: lookup, fallback, reactivity. A future need for
pluralisation or interpolation is a different system, not an extension of this
one.

### Language

`createViewer` resolves the language from the address's first segment
(`#/fr/…`), then the visitor's remembered choice, then their browser's
preferences, then English — skipping at every step anything the website does
not offer. Every address carries it, single-language websites included
(ADR 009), so a page can be linked and shared in the language it was read in;
an old `?lang=` becomes the prefix, and the switcher changes only the prefix. Legacy MWNF's own codes `se`, `ch` and `si`
(`LEGACY_LANGUAGE_CODES`) select `sv`, `zh` and `sl` on a website that offers
the ISO code, so an old link keeps its language. `lang` and `dir` are set on
`<html>`, so a right-to-left language renders right to left.

### Which languages a website offers

One rule for every website: the package declares the site's languages in
`manifest.site.languages`, in switcher order, each with its native label;
the website offers those that its items actually have content in.

```js
import { languageLabels, offeredLanguages } from '@museumwnf/viewer-core'

const languages = offeredLanguages()
export default {
  languages,
  navigation: { languages: languageLabels(languages) },
}
```

| Export | Meaning |
| --- | --- |
| `offeredLanguages({ declared?, entity = 'items' })` | `declared ∩ availableLanguages(entity)`, in the declared order; `declared` defaults to `manifest.site.languages`, and a website's own `declared` can only narrow that list, never widen it. A package that declares none offers every language its items have content in, alphabetically. |
| `languageLabels(codes)` | `[{ code, label }]` for the switcher, the label from the manifest and the code in capitals where there is none |

The rule is tested once, by the helper every website runs in its own suite:

```js
import { checkOfferedLanguages } from '@museumwnf/viewer-core/testing'
expect(checkOfferedLanguages(config)).toEqual([])
```

It reports every offered language without item content, an order that is
not the declared one, a switcher that lists something else, and a language
without a label. A website that narrows the package's declaration passes the
same list to the check — `checkOfferedLanguages(config, { declared })` — so
that it is held to the rule it actually applies.

### Record language

The site language and the language a record is read in are two different
things. The site language is negotiated once and holds for the whole visit;
a record may carry languages the site does not offer. A record renders in
the site language when it carries it, in English when it does not, in its
first language when it has neither — and the visitor may toggle the record
they are reading into any language it carries. That toggle is view state:
not in the URL, never changing the site language, forgotten when the site
language changes or another record is shown.

```js
import { useRecordLanguage } from '@museumwnf/viewer-core'
const { language, languages, dir, select, reset } = useRecordLanguage(item)
```

`item` is a ref, a computed or a getter; `item.languages` says what it
carries (`{ entity: 'items' }` reads the entity's translation files when a
record says nothing; `{ languages: () => [...] }` overrides both). `language`
is the resolved language, `dir` its direction for a `dir` attribute,
`select(code)` the visitor's toggle, `reset()` its undo.

### Records: `useEntities()` (the standard way a website reads them)

Every entity is one hashed chunk, fetched the first time a page asks for it
and shared by every page after. A website never imports a package file
itself — `import … from '@inventory-data/…'` in site code is forbidden — and
keeps no copy of the records: it reads them through here.

```js
import { computed } from 'vue'
import { entityRef } from '@museumwnf/viewer-core'

export const items = entityRef('items')
export const partners = entityRef('partners')
export const itemById = computed(() => new Map((items.value ?? []).map((i) => [i.id, i])))
```

| Member | Meaning |
| --- | --- |
| `<name>` | a shared ref per requested entity: `null` until its chunk has arrived, the records after |
| `ready` | a promise for all of them |
| `loaded` | the same, as a boolean |
| `byId(name, key = 'id')` | a cached `computed` Map of the records by `key` |
| `loadEntities(names)` | the load itself, for a route guard or a resolver |
| `entityRef(name)` | the shared ref alone, loading nothing — what a data composable exports at module level, so that importing it costs nothing and the routes that read an entity are the ones that declare it |

A route that declares `meta: { entities: ['items'] }` has them loaded by the
router before its view is created, so the view never sees `null`; until the
first route has resolved, the page shows `core.status.loading`.

### List pages

The engine of a results page — what every website's browse and search
pages do before they render a row. Behaviour only; the controls and rows are
viewer-layout's, and which filters exist, in what order, with what labels,
is the site's.

| Export | Meaning |
| --- | --- |
| `useListQuery({ keys, page = true })` | `{ filters, page, active, apply(patch), reset(), goToPage(n) }` — filters and page bound to the route query. Encodes the routing convention once: filters in the query, `page` dropped when 1, `push` for a filter change (a new place in history), `replace` for a page change, page back to 1 when a filter changes; navigates on the current route by name. Query parameters the page does not own (`lang`) travel untouched. |
| `paginate(list, page, size = 20)` | `{ total, lastPage, currentPage, from, to, rows }`; a page past the end clamps. The size is the site's: twenty on the standalone sites, nine on the DXA sites. |
| `usePagination(list, { page, size })` | the same over reactive sources |
| `sortChronological(list, { key = 'start_date', undated = 'last' })` | a new array, by year, undated last |
| `facetOptions(records, spec)` / `useFacets(records, spec)` | `{ [facet]: [{ value, label }] }` — the values the records in front of the filter carry, labelled by the site's own helper, sorted. A facet is `{ field }` or `{ values(record) }`, plus `label(value)`, `include(value)`, `sort` (`'label'`, a comparator, `'none'`), `capitalize`. Pass all records for options that never narrow (the standalone rule) or the matching subset for dependent facets (the DXA rule); the helper reads what it is handed. |
| `inDateRange(record, { begin, end, mode })` / `dateRange(list, …)` | the two legacy date rules, named and never merged: `'overlap'` (Islamic Art, Baroque Art, Sharing History — a record whose span touches the window, tolerating one date) and `'contain'` (the DXA sites — a record whose span lies inside it; an undated record is out). A site names its mode once. |
| `yearBuckets(records, t)` / `yearBucketsFromRange(min, max, t)` | the legacy era buckets (`[{ value, label }]`, coarser the further back), whose values are in shareable URLs and therefore reproduced rather than improved; `t` supplies `catalogue.era.*` |
| `eraLabel(year, t)`, `roundOutward(start, end)` | "1193 AD" / "502 BC"; a record's dates rounded outward to the century |
| `useKeywordIndex(entity, { grammar, fields, haystack, language, rank, expand })` | `{ search, reset }` — the two search engines under one interface. `grammar: 'fields'`: `fields` maps a field name to `(record, text) => string \| string[]`, `search([{ field, keyword, cond }])` folds the rows with AND/OR (the `database.php` form). `grammar: 'boolean'`: `haystack(record, text)` returns the strings searched, `search('+word -word word* "a phrase"')` ranks by the legacy full-text grammar. `language` is the translation the text is read in. Every value is read as plain text through the pipeline; haystacks are cached per record and language and dropped when that language's translations change. `rank: 'hits'` (fields grammar only, off by default): the matches ordered by how many rows of the query each matched, then chronologically, undated last (legacy `ORDER BY nn DESC, pkdate ASC`) — pass `sort: false` to a composed results page so it does not sort again. `expand(keyword, language) => string[]` (fields grammar only, off by default): alternative spellings of a keyword, searched alongside it. |
| `glossaryExpansion({ entity = 'glossary' })` | an `expand` hook: a term equal to one of a glossary entry's spellings (in `language`, falling back to English) expands to every spelling of that entry in that language — legacy's keyword-to-glossary lookup. |
| `countryExpansion({ entity = 'countries' })` | an `expand` hook: a term equal to a country's name (in `language`, falling back to `internal_name`) expands to that country's id — legacy's `keyword`/`location` country rule; whether a record's country is part of what a field searches is that field's own getter. |
| `combineExpansions(...expand)` | one `expand` hook that runs every one given and concatenates the results — `useKeywordIndex`'s `expand` takes one function. |

### Timelines

Legacy's country chronology (`hcr`) is one merged, year-ordered list per
country, and an exhibition can carry its own narrative chronology instead
(`source: 'site'` on its `timelines.json` row, or legacy's `thg_local`) or split the merge by
which exhibition each event belongs to (Sharing History). Seven websites'
Timeline pages are all one of these three axes over the same event shape.

| Export | Meaning |
| --- | --- |
| `useTimelineEvents({ scope, countryLabel, countryIdForCode, tr, timelinesEntity, eventsEntity })` | `{ countries, yearRange, yearBuckets(t), hasTimeline, usesLocalTimeline, findEvents({ country, collection, begin, end }) }`. `scope` is `'country'` (the worldwide merge), `'local'` (an exhibition's own chronology, the row `isSiteTimeline` finds, in place of the merge — `countries` is empty, there is nothing to filter by) or `'collection'` (the merge again, plus a `collection` filter on the exhibition a timeline is bound to, `null` meaning the Permanent Collection). `countries` is one entry per country with a chronology, `{ value, label }`, alphabetized, with an `{ value: 'all', label: null }` marker first (never, for `'local'`) — the marker carries no label of its own so a picker names it through its own catalogue entry. `countryLabel(id)` labels a country; the DXA legacy 2-letter code table stays out of the engine (the DXA families' data layer carries it, `/dxa`), so a caller passing one instead resolves it through `countryIdForCode(code)`. `tr(id)` returns an event's translated fields, already resolved for entity and language, the same way a site's own data composable already binds it. `findEvents` returns the scope's events in `[begin, end]`, chronological, `display_order` breaking a tie on `year_from`, an event with no year at all last. |
| `isSiteTimeline(row)` | whether a `timelines.json` row is a site's own narrative chronology: `source: 'site'` (a package built from the inventory's own data, inventory-app#2727) or legacy's `thg_local` |
| `overlapsRange(event, begin, end)` | legacy `class.hcr.inc.php`'s overlap rule, standalone: a dated event overlaps once its known end is past `begin` and its start is before `end`; an open-ended event (no known end) overlaps on its start alone; an undated event matches nothing but an unbounded search. |
| `effectiveYearTo(event)` | `event.year_to`, or `null` when it is `0` or absent — legacy's convention for an open-ended period. |
| `eventDateLabel(event, text, t)` | the label under an event, trying in order: a narrative chronology's own period name (`text.name` — a sort key there, not a label), a curated description pair (`text.date_from_description` / `text.date_to_description`), and the derived year range through `eraLabel`, for the worldwide merge which has neither. |

### Record pages

The engine of a record page, on top of `useRecordLanguage`. The field list
is the site's — `sheetRows` turns a spec into rows — and the components are
viewer-layout's.

| Export | Meaning |
| --- | --- |
| `useRecordSheet(record, { entity, translations, attribution })` | what `useRecordLanguage` returns, plus `text` (the record's translation in the active language, falling back to English), `ready` (the entity and every named related entity loaded, in the active language and in English), `terms` (`[{ id, word, definition, spellings }]` for the record's `glossary_ids` that have a row in the active language — none through another language), `glossary` (the `[{ id, spelling }]` list the renderers take) and `attribution` — when `attribution: ['author', 'copy_editor']` names fields that are proper names, the first other language of the record that has them supplies them (`{ from, author, … }`), for a site that asks; no platform sheet does, since legacy printed a language's own credits only. |
| `sheetRows(spec, ctx)` | `[{ key, label, render, value, html }]` from `[{ key, label, value, render, when, join }]`: `value` a function of `ctx` or the name of a field of `ctx.text`; `render` one of `inline`, `block`, `plain` (through the pipeline, with `ctx.glossary`), `link`, `custom` (handed back for a slot); `when(ctx)` gates the row; empty values are dropped. "Materials/techniques" on one site and "Type" on another for the same field are both legacy facts, and both are a spec entry. |
| `useGlossaryPopup(entries)` | `{ active, onClick, close }` — one delegated click on the sheet's container answers the term rendered as `.gloss-term` |
| `searchGlossary(input, language)` | the terms with a row in `language` whose spelling starts with the input, for a glossary search box |
| `glossaryTermsForText(text, language, { entity })` | `glossaryTermsFor`'s counterpart for a text with no `glossary_ids` column — a dynasty history, a theme essay: `[{ id, word, definition, spellings }]` for every glossary term whose spelling occurs in `text`, matched the same word-bounded way `md`/`renderBlock` highlight it. Pass the result through `glossaryEntries` for the `glossary` option the renderers take, the same as `terms`/`glossary` from `useRecordSheet` |
| `citation({ author, name, project, publisher, year, permalink, inWord })` | the sentence under a sheet, assembled from parts in order rather than written into a text with holes; `permalink` is the page's own address, e.g. from [`sourceUrl()`](#the-declaration-outside-a-component) |
| `relatedRecords(record, { entity, language })` / `useRelatedRecords` | `{ inPackage: [{ reference, record, justification }], outside: [reference] }`, the justification in `language` only — a reference the package does not hold stays a reference; nothing is dropped and nothing invented |
| `pictureCredits(picture, language)` | `{ photographer, copyright }` of an item picture in `language`, from the package's per-language `photographers` / `copyrights` maps, as legacy kept and printed them; the flat `photographer` / `copyright` of a package exported before the maps |
| `timelineLinkFor(record, { name, keys, country, round })` | the route location of the timeline results for the record's country and dates, or null |

### Collection trees

`useCollectionTree` — a collection tree rooted at a purpose marker, over a
flat `collections.json`-shaped array (`{ id, parent_id, display_order, type,
purpose, items }`). Four sites each walked this tree from a purpose marker
by hand — three by `parent_id`/`display_order` over `collections.json`
(islamicart's Artistic Introduction and Exhibitions, baroqueart, sharing
history's Exhibitions/themes/chapters), one with the equivalent tree
pre-built as `themes.json` (the DXA sites) — and each wrote the same reverse
"collections containing this item" scan by hand. This is that walk, written
once.

```js
import { useCollectionTree } from '@museumwnf/viewer-core'

const exhibitions = useCollectionTree({ purpose: 'exhibitions-root', entity: 'collections' })
const { root, children, breadcrumb, itemsUnder, containing, previous, next } = exhibitions
```

| Export | Meaning |
| --- | --- |
| `useCollectionTree({ purpose \| rootId, childType?, entity = 'collections', order = 'display_order' })` | the reactive form, over `entityRef(entity)`: empty (not an error) until that entity's chunk has arrived. `purpose` finds the root by its `purpose` field; `rootId` takes a node's id directly (for a site that resolves a marker's single child as the real root itself, as islamicart's Artistic Introduction does). `childType` filters a node's children by `type`, in one of three forms: a string holds every level to that one type — not only the root's — for a tree whose marker also parents siblings that are not real tree nodes (sharing history's country-specific "National Context" collections, which sit next to the real themes); an array, indexed by depth below the root, where `childType[0]` filters the root's children, `childType[1]` filters their children, and so on — a depth past the end of the array is unfiltered (Sharing History's exhibitions → themes → chapters uses `['exhibition', 'theme', 'subtheme']`; a tree rooted at one exhibition uses `['theme', 'subtheme']` instead); a function `(node, depth, parent) => boolean` for anything else. |
| `root`, `byId` | reactive: the root node (`null` if the purpose/id is not found), and a `Map` of every node in the tree by id |
| `children(id)` | a node's children, in `order` |
| `parents(id)` | the ancestor chain, root-first, node itself excluded |
| `breadcrumb(id)` | `parents(id)` plus the node itself |
| `itemsUnder(id)` | the item ids under a node — its own plus every descendant's, depth-first, each once |
| `containing(itemId)` | the nodes an item is directly attached to (not recursive — a page's items do not make its theme "contain" them; walk up with `parents` from what this returns for that) |
| `walk()` | the tree flattened depth-first, root excluded |
| `previous(id)` / `next(id)` | over `walk()`, by index — which is what crosses a branch boundary for free, and is `null` at either end or for an id the tree does not carry |
| `buildCollectionTree(collections, { purpose \| rootId, childType?, order? })` | the pure function `useCollectionTree` reads through `entityRef` for; usable directly outside a component. `childType` takes the same string / array / function forms as above. |
| `collectionTreeFromThemes(themes, { childType?, order? })` | the same interface from a `themes.json` shape (`sub_themes[]` nested, `pictures[].picture_item_id` for content) instead of a flat, `parent_id`-linked array. `root` is always `null` — a `themes.json` package is already the whole tree, an ordered array of top-level themes, with no marker record to key a root on. Also reachable reactively as `useCollectionTree({ source: 'themes', entity: 'themes' })`, where `purpose`/`rootId` do not apply. |

### Partners

Seven partner lists group by country seven ways — the standalone sites
bucket a country's partners into "main" and "associated" on a `level`
field and render an accordion; the DXA sites group the same way with an
A–Z / Z–A toggle and no tiers. `parent_id` is carried on a third of the
standalone partners and read nowhere: legacy nested an associated partner
under the main partner it belongs to.

| Export | Meaning |
| --- | --- |
| `groupByCountry(records, { label, tier?, order = 'asc' })` | `[{ country, label, main, associated }]`, one entry per distinct `country_id`, sorted by `label`. `label(country)` names a group's country, the same shape as a facet's `label(value)`. `tier` names the field that marks a main partner (the converged shape's `level`); a record is associated only when its tier value is a non-empty value other than `'partner'` (legacy values: `'associated_partner'`, `'minor_contributor'`); `null`, `undefined`, `''`, or `'partner'` mean main. Without a `tier` every record is main, which is the DXA lists' plain grouping. Partners keep the order `records` was given in within each tier. |
| `partnerHierarchy(partners)` | `{ children(id), parentOf(id), roots }` from `parent_id`: `children(id)` a partner's associated partners, `parentOf(id)` the main partner it belongs to (or null), `roots` every partner with no parent in the list or whose `parent_id` points outside it. |
| `partnerView(partner, text, ctx)` | The view-model every rendering of one partner reads — `@museumwnf/viewer-layout`'s `PartnerPanel` in each of its variants: `{ id, type, name (inline HTML), plainName, city, country, location, logos: [{ url, alt, type }], pictures: [{ url, alt, caption, photographer, copyright }], description (block HTML), contact: { address (block HTML), phone, fax, email, website: { url, label } \| null, links: [{ url, label }] }, persons: [{ title, name, phone, fax, email }], hasContact, map: { latitude, longitude, zoom, label } \| null, itemCount, hidden, route, objectsRoute }`. `text` is the partner's translation in the language shown. `ctx` carries only what differs by family: `countryLabel(id)`, the renderers (`md`, `mdInline`, `mdStrip`, the package's by default), `route(partner)`, `objectsRoute(partner)` and `hidden(partner)` (a hidden partner keeps its name and loses both links). Contact persons come from `contact_persons`, in order, keeping those with a name or a title (the legacy `contact_person_1`/`_2` pair is not read). A picture's caption is its `alt_text`. A website or link with no scheme gets `https://`; any scheme other than `http(s)` is dropped. |

### Conventions

| Export | Meaning |
| --- | --- |
| `useSection()` | the `meta.section` of the current route — see Routing |
| `useFeaturedRecord(entity, { withImage = true, seed, filter })` | one record at random for a landing page's spotlight, among those with an image; null until the entity is loaded; `seed` pins the pick; `filter(record)` applies a site's own visible rule first |
| `sectionMeta(chrome = [])` | returns `meta(section, ...entities) => ({ section, entities: [...chrome, ...entities] })` — a route's `meta` in one call, `chrome` being the entities every page of the site loads regardless of which one it is |
| `mwnfPortalPages` | the portal's own pages a site's footer links to (`chronology`, `support`, `volunteers`, `honoraryCommittee`, `commemoration`, `pressLounge`, `languagePolicy`, `leagueOfArabStates`, `cafeteria`, `partnerList`) — frozen, kept apart from `mwnfLinks` so the DXA configs' `links` do not change |
| `mwnfLinks` | the portal and sibling-site addresses the four DXA configs each repeat under `links` — frozen, spread into a site's own `links` rather than retyped |

#### Projects, from the data package (epic metanull/inventory-app#1727)

`manifest.projects` — a project UUID → `{ name: { <lang>: '…' }, site_url, related_database_url, artistic_introduction_url }` map, emitted by every exporter since #1727 phase 2 — is project data read from the data package a project's own exporter writes, not carried in viewer-core. It is additive: a package built before phase 2 simply has no `projects` key, and every function below reads that exactly like an unknown project id — `null`, never a throw.

| Export | Meaning |
| --- | --- |
| `projectLabel(manifest, projectId, lang)` | `manifest.projects[projectId].name[…]`, with the same language fallback every translated field in this package follows (`resolveRecordLanguage`): `lang`, then this package's base language (`en`), then the entry's first carried language. `null` when the package has no `projects` section, `projectId` isn't a key of it, or the entry names nothing. |
| `projectLinks(manifest, projectId)` | `{ siteUrl, relatedDatabaseUrl, artisticIntroductionUrl }` from the same entry (camelCased, individually nullable — a project may simply have no value for one). `null` for the whole result when the package predates the section or doesn't carry `projectId`. |
| `useProjects()` | `{ label(projectId, lang?), links(projectId) }` bound to the installed data package and active language. |

What each of the sites' former legacy-key usages reads now, from `manifest.projects` (see CHANGELOG.md 2.0.0 for the full removal/migration notes):

| Formerly | Now reads |
| --- | --- |
| RecordView citation line (`projectName(record.project_key, t)`) | `projectLabel(manifest, record.project_id, lang)` / `useProjects().label(record.project_id)` |
| ItemSheet "Source database" line + `mwnf-chip--<family>` colour | `projectLabel`, plus a site-config map from project UUID to a CSS token |
| "Search related database" block | `projectLinks(manifest, projectId).relatedDatabaseUrl`, rendered iff non-null |
| Artistic Introduction link | `projectLinks(manifest, projectId).artisticIntroductionUrl`, iff non-null |
| Search-scope include-EPM checkbox | the site's own `dataset.config.js` scope list (epic decision 5) |
| Partner Museums/Institutions split | `partner.project_uuids` matched against a site-config list (epic decision 5) |

### `@museumwnf/viewer-core/dxa`

This entry is the data half of the DXA family layer; the family's pages are
in `@museumwnf/viewer-layout/dxa`. The galleries are one site with different
data, and so are the exhibitions — the legacy served each family from one
application — so what is the same on every site of a family lives here
once instead of in each site.

What may go here: a composable or a constant that only the gallery or the
exhibition family uses, and that is the same on every site of that family,
including the data instance each site of the family builds from these
composables. Each family keeps its own composables, never one that papers
over the two: the difference between the families is real behaviour (the
exhibition's per-language-build 404 gate, its own local-vs-country timeline
switch, its manifest-driven citation line). A difference between two sites
of one family is a `config` value, not a copy. Nothing outside `/dxa`
imports from it; it builds only on what the root publishes.

A site composes its own data/catalogue/timeline/partner/sheet module from
these, threading the `data` object one family's
`useGalleryData()`/`useExhibitionData()` call returns into the rest — the
same explicit parameter every function below takes, rather than each
re-reading a module-level singleton:

```js
import {
  useGalleryData, useGalleryCollection, useGalleryTimeline, useGalleryPartner, useGallerySheet,
} from '@museumwnf/viewer-core/dxa'

const data = useGalleryData()
const collection = useGalleryCollection(data)
const timeline = useGalleryTimeline(data, collection)
const partner = useGalleryPartner(data, collection)
const sheet = useGallerySheet(data)
```

No export below reads a site name, a legacy project key, or a UUID: what a
family's composables need beyond the data package itself is a `config`
parameter (currently unused by either family — every DXA site so far
shares the same entity list and catalogue shape; documented per function
below for whichever future site needs its own).

| Export (gallery / exhibition) | Reads | Returns |
| --- | --- | --- |
| `useGalleryData(config)` / `useExhibitionData(config)` | `config.eager` (entity names `loadEnglish` loads eagerly; default the family's own list, the exhibition's also carrying `themes`) | the family's whole data layer: `tr`/`md`/`mdInline`/`mdStrip`/`labelOf`/`loadEnglish`/`translations`, every entity and lookup map (`items`, `partners`, `countries`, `tags`, `dynasties`, `timelines`, `timelineEvents`, …), the routes (`itemRoute`, `partnerRoute`, `partnerObjectsRoute`), the DXA legacy country code both ways (`countryIdForCode(code)`, idempotent on an id, and `countryLabel(countryId)`, one table the collection and the timeline both read), `chromeImage`, `manifest`, `defaultLang`, plus family-specific fields (gallery: `siblingGalleries`/`pickSiblings`; exhibition: `isHiddenPartner` (the site's `exhibition.hiddenPartners` when its config sets them, else the package's `hidden_partner_ids`), `isInstitution` (a partner typed an institution whose own project is not Sharing History's, by the manifest's `home_site`), `isExploreRecord` (no `project_id`), `projectHomeSite`, `projectName`, `exhibitionTitle`/`exhibitionSubtitle`/`exhibitionHeadline`/`bannerCaption`, `siblingSites`) |
| `useGalleryCollection(data, config)` / `useExhibitionCollection(data, config)` | the `data` object above; `config` unused today | `FACETS`, `tile(item, t)`, `collectionResults` (the `CatalogueResultsView` spec), plus the facet-value helpers (`countryIdForCode` — the data layer's —, `tagId` and `tagLabel`: a tag facet is keyed on the tag's own `id`, and a legacy value in an old link is read through the site's own `legacyPaths.tags` (`useSiteConfig()`), as the facet's `canonical`; exhibition's `tagLabelForLegacy` is a deprecated alias of `tagLabel`; gallery's own `hasEveryTag`) |
| `useGalleryTimeline(data, collection, config)` / `useExhibitionTimeline(data, collection, config)` | `data`, the `collection` object above (for its `tile`); `config` unused today | the timeline specs (`timelineResults`/`timelineSpec`, `timelineGallery`/`timelineGallerySpec`), `timelineEvents` (viewer-core's `useTimelineEvents` engine — for an exhibition, the one its flags put in force, country or local), and the data layer's `countryLabel`/`countryIdForCode`; the gallery adds `timelineGalleryItems`, the exhibition `usesLocalTimeline` and `hasTimeline` for its local-vs-country chronology switch, decided by the site's `exhibition.timeline` (`'site'`, `'country'` or `false`) when its config sets one, else by the package's `has_timeline`/`has_country_timeline` |
| `useGalleryPartner(data, collection, config)` / `useExhibitionPartner(data, config)` | `data`, and (gallery only) `collection` for its `tile` | `partnerList`/`partnerListSpec`, `partnerSheet`/`partnerSheetSpec`, and (gallery only) `partnerObjects` — the exhibition shape's `partnerSpecs.js` never carried an objects-page spec |
| `useGallerySheet(data, config)` / `useExhibitionSheet(data, config)` | `data`; `config` unused today | `{ itemSheet }`, the `RecordView` spec — the exhibition shape's `citation.project` reads `data.projectName`, absent from the gallery shape |
| `PAGE_SIZE`, `DATE_MODE`, `FACET_CATEGORIES`, `FACET_LABEL_KEYS`, `useFacetLabels()` | — | the five THG catalogue facets, shared verbatim by both families (nine tiles a page, containment dates, `type`/`dynasty`/`subject`/`material`/`artist`) |
| `useGalleryItemDetail(data, timeline)` / `useExhibitionItemDetail(data, timeline)` | `data`, the family's `timeline` object; the site's `projectColors` and `noticeProjects` through `useSiteConfig()`, read lazily (a record's own boolean `notice` wins over `noticeProjects`) | `{ itemDetail }`, the item page's `RecordSheetView` spec: the family sheet plus the source-database chip, the Explore-partner notice, the holding-museum link (none for an exhibition's hidden partner), and the related block's labels, outside-reference chips, dynasty popouts and timeline popout. The exhibition gives a record with no project the `mwnf-chip--Explore` chip, and its "search this period" link carries only the timeline controls' keys |
| `useExhibitionThemes(data)` | `data` | the exhibition's themes: `themeTree` (a `useCollectionTree` over themes.json, `entity: 'themes'`), `themes`, `aboutTheme`, `listedThemes`, `themeByRouteId`/`themeRouteId` (legacy's `display_order - 1`), `romanFor`, `themePictures`, `pictureById`, `themeText`/`pictureText`, `owningTheme`, `subIndexOf`, `pictureParent`, `itemDetailString`, and `useThemePictures(node)`, the live `pictures` `PictureGallery`/`PictureNarrative` read |
| `buildThemePictures(nodePictures, deps)`, `romanFor(displayOrder)` | — | the pure halves of the above: a node's pictures with their `related`/`backRelated` links resolved across the whole tree, and legacy's Roman theme numeral (display order 2 is "I") |

### The declaration outside a component

| Export | Meaning |
| --- | --- |
| `useSiteConfig()` | the configuration `createViewer` received, injected inside a component and read from the application outside one |
| `mediaUrl(path, size = 'hi_res')` | `${config.media.legacyHost}/${size}/${path}` for a legacy media path the package carries; an address is returned as it is |
| `useSiteRights()` | `{ holder, termsUrl, attribution }` from the data package's `manifest.rights`; a package with no such block offers no holder or attribution, and `termsUrl` falls back to `mwnfLinks.legalNotice` |
| `siteAddress({ site, path, query, lang, base })` | **the one builder of every address** (ADR 009): `<base>/#/<lang><path>?<query>`. `site` is another site's slug (this one when omitted), beside this one or under `NEW_SITES_PARENT`; `lang` is the visitor's language by default, none with `null` (the target negotiates); a `lang` in the query becomes the prefix. Null for a slug that is not one |
| `buildAddress({ base, path, query, lang })`, `parseSiteAddress(address)` | the same without a site config (an exporter's, through `/legacy-addresses`), and its reverse |
| `recordRef(id, name)`, `slugify(name)`, `shortId(id)`, `parseRef(ref)`, `findByRef(records, ref)` | a record's reference `<slug>-<short id>` and its parts (ADR 009, B) |
| `routeRecordId(route, param = 'id')` | the full UUID a reference param of the route names (`meta.refs`) |
| `sourceUrl(route)` | the address of `route` on this site (`siteAddress`), language included, for — a route already resolved (its `fullPath` read as it is) or a raw location the installed router resolves; null when the website declares no `site.origin` |
| `globalSearchUrl({ q, lang })` | the global search's address for `q` in `lang` (the prefix), with this site's slug as `source` (and as `site` with `globalSearch.site: true`); null unless the site sets `globalSearch`. It never takes an address from content: the search site accepts only slugs from its own list of sites |
| `useGlobalSearch()` | `{ enabled, url(q, lang) }` for a component, such as viewer-layout's search box |
| `siteSlug()` | this site's slug: `site.slug`, else the last segment of `site.origin`; null when neither is a valid slug |
| `myCollectionAddUrl(record, site, lang)` | `<my collection>#/<lang>/add?site=&id=`, the full UUID (a command, not a record's address): the reference only, never a title, text or picture; null when the id is not an inventory UUID, the site not a slug or the language not a two-letter code |
| `useMyCollection()` | `{ enabled, url, addUrl(record, lang) }` for a component: `enabled` is `features.myCollection === true`, `addUrl` is null when it is off |

### `useDataPackage()` → data access (the only allowed way to read the data package)

| Member | Type | Meaning |
| --- | --- | --- |
| `manifest` | object | parsed `manifest.json` |
| `languages` | string[] | `manifest.languages`, default `['en']` |
| `entityNames` | string[] | one entry per `<entity>.json` file |
| `loadEntity(name)` | `Promise<Array>` | lazy-loads and returns the records of one entity |
| `availableLanguages(entity)` | string[] | languages `translations/<entity>.<lang>.json` actually exists for |
| `loadTranslations(entity, lang)` | `Promise<object>` | lazy-loads `translations/<entity>.<lang>.json` (id → translated fields); `{}` if the file is absent. Cached. |
| `translations(entity, lang)` | object | the already-loaded map for that pair; `{}` if not loaded yet |
| `tr(entity, id, lang, fallbackLang = 'en')` | object | one record's translated fields, falling back to `fallbackLang` then `{}` — reads only what's already loaded |
| `trRecord(entity, id, lang, fallbackLang = 'en')` | `{ fields, language }` | the same whole-row choice as `tr`, plus the language read (`null` when no row is loaded), so a page marks the text with its real language |
| `trFields(entity, id, lang, fallbackLang = 'en')` | object | **Deprecated** (mixes languages inside one record; use `tr`/`trRecord`; removed once Explore is off it). One record's translated fields in `lang`, each field it lacks (empty or null) taken from `fallbackLang`: a row with its name and no introduction reads its own name and the fallback's introduction. `tr` keeps its whole-row fallback |

**Language-keyed maps** (`{ en: 'Title', fr: 'Titre' }`, in a manifest or a record): `inLanguage(map, lang, fallbackLang = 'en')` takes one value whole, in `lang` when it is there and not empty, else in `fallbackLang`, else the map's first non-empty value; `pickInLanguage` returns `{ value, language }`. Both are exported from `@museumwnf/viewer-core` and `@museumwnf/viewer-core/i18n`. Use them rather than `map[lang] ?? map.en`, so every text falls back the same way, whole.

Always resolve a per-language file by name through `loadTranslations`/`translations`/`tr` —
never `import(\`...${lang}...\`)`. A dynamic import with an interpolated
specifier can't be resolved statically, so the bundler falls back to bundling
every language of that entity eagerly instead of Vite's dedicated glob-import
path; for a dataset with a large or many-language translation set this can
turn a several-second build into a build that hangs for hours in CI — this is
what made islamicart's production build unable to finish.

### A website's data composable

`useCatalogueData` is the wrapper half of what every site's own data
composable had written for itself: the same three-line `tr`, the same
memoised `loadEnglish`, the same one-shape label helper, the same
`md`/`mdInline`/`mdStrip` re-export, around whichever entities and
visibility rules were the site's own. Call it once, at the top of the
module, and re-export what it returns beside what is genuinely the site's —
routes, legacy key mappings, chrome images, sibling lists.

```js
import { useCatalogueData } from '@museumwnf/viewer-core'

const catalogue = useCatalogueData({
  eager: ['items', 'partners', 'countries', 'glossary', 'dynasties'],
  visible: {
    // A per-build language filter, a hidden-partner rule, a display-status
    // check are all "which records this build shows" — declared here once,
    // instead of coded into every page that lists that entity.
    items: (i) => !i.languages?.length || i.languages.includes('en'),
    partners: (p) => !hiddenPartnerIds.has(p.id),
  },
})

export const items = catalogue.entity('items')
export const itemById = catalogue.index('items')
export const { tr, md, mdInline, mdStrip, labelOf, loadEnglish } = catalogue
```

| Export | Meaning |
| --- | --- |
| `useCatalogueData({ eager, defaultLanguage = 'en', visible = {}, glossary = true })` | `eager` names the entities `loadEnglish` loads — every entity the package carries, by default. `defaultLanguage` is what `tr`, `labelOf` and the glossary binding read. `visible[name]` is a predicate `(record) => boolean`, applied by `entity(name)`/`index(name)` when one is declared. `glossary` turns off the default binding on `md`/`mdInline`; either still takes a caller's own `glossary` regardless. |
| `tr(entity, id, lang = defaultLanguage)` | one record's translated fields, falling back to `defaultLanguage` then `{}` |
| `md(text, opts)` / `mdInline(text, opts)` | `md`/`mdInline` from the package, with the site's own glossary (every term in `defaultLanguage`) bound as the default `glossary` — a caller passing its own (a record's own terms, not every term in the package) is still honoured |
| `mdStrip(text)` | the package's own, unchanged — plain text carries no highlighting to bind |
| `loadEnglish()` | loads `defaultLanguage` for every entity in `eager`, once, memoised |
| `labelOf(entity, id, { fallback = 'internal_name' })` | `mdStrip(tr(entity, id).name ?? record[fallback] ?? id)` — the one label shape every site wrote, for a list, a dropdown, an alt text |
| `entity(name)` | `entityRef(name)`'s records, narrowed by `visible[name]` when one is declared; `null` until that entity's chunk has arrived, the same as `entityRef` |
| `index(name, key = 'id')` | a `Map` of `entity(name)`'s records by `key` — the visible ones, unlike `byId` |
| `availableLanguages`, `loadTranslations`, `translations` | the package's own, re-exported so a site reads everything through the one object |

### The catalogue data layer

`useCatalogue` is `useCatalogueData` plus what a catalogue site — a
standalone product, or a new product scaffolded from `website-template` —
otherwise re-types for itself: the catalogue entities, their lookups, the
labels, the routes and the one result row. A site calls it once, in its
`data.js`, and keeps next to it only what is its own (a scope rule, a
collection tree, its legacy address mappings).

```js
import { useCatalogue } from '@museumwnf/viewer-core'

export const data = useCatalogue({
  eager: ['items', 'countries', 'partners', 'dynasties', 'glossary'],
  visible: { items: (item) => item.display_status !== 'N' },
})
data.loadEnglish()

export const { items, itemRow, countryLabel, tr, md, mdInline } = data
```

| Export | Meaning |
| --- | --- |
| `useCatalogue(options)` | `useCatalogueData(options)`'s own return, plus: `items`, `countries`, `partners`, `dynasties` (the visible records, `null` until loaded); `itemById` (every item, the visible rule not applied — for a page that deliberately shows a hidden one), `partnerById`, `countryById`, `dynastyById`; `itemLabel(item)`, `countryLabel(id)`, `partnerLabel(id)`, `dynastyLabel(id)` (plain text, `''` for nothing); `itemRoute(item)`, `partnerRoute(partner)` (the `item`/`partner` routes by name); `itemRow(item, meta = ['country', 'dates'])` — the row `RecordList`/`RecordGrid`/`RelatedRecords` share, `meta` naming what follows the name in order: `'country'`, `'dates'`, `'location'`, `'dynasties'`, `'holder'` (the partner, only when the package carries it), or a function `(item, text) => string` |
| `CATALOGUE_PAGE_SIZE`, `CATALOGUE_DATE_MODE` | `20` and `'overlap'`: the standalone pages' size and date rule (decision D5) — named apart from `/dxa`'s `PAGE_SIZE`/`DATE_MODE` (`9`, `'contain'`), which a DXA site imports next to this root |
| `objectsAndMonumentsSummary({ matching, t })` | legacy's "[N objects, M monuments]", a results spec's `summary` |

The field search of the legacy `database.php` form — keyword rows each
naming a field, folded with AND/OR — around `useKeywordIndex`'s `fields`
grammar:

| Export | Meaning |
| --- | --- |
| `searchFields({ dynastyLabel })` | the haystack of each field, as legacy's form searched it: `keyword`, `name`, `location`, `provenance`, `patron`, `artist`, `material`, `other`, and `dynasty` when a `dynastyLabel` is given |
| `searchFieldOptions(fields)` | `[{ key, label }]` (entry names), in legacy's order, for the fields `fields` carries — `SearchFormView`'s `fields` |
| `useSearchFieldOptions(fields)`, `searchFieldLabel(key, t)` | the same resolved, `[{ value, label }]`, for a select a site draws itself; one field's label |
| `searchRows(filters, count = 4)`, `searchRowKeys(count = 4)` | the keyword rows the query carries (`q`/`field`, then `qN`/`fieldN`/`opN`), and their query keys for a results spec's `keys` |
| `searchedFor(filters, t, { rows, extras })`, `searchSummary(ctx, options)` | the "Name: "bowl" · OR Location: "Cairo" · From 900 · Language: FR" line — `extras`, `(filters, t) => string`, append a site's own parts — and the results summary built on it (what was searched, or all items; then the count) |
| `useFieldSearch({ fields, entity = 'items', rows = 4, rank = 'hits', expand })` | one long-lived index (the glossary and country expansions by default), its search language following the query's `lang`; `narrow(list, filters)` is a results spec's `narrow` — the matches in rank order, kept to the scoped `list`. Pass `sort: false` to the spec. |

`useFeaturedRecord(entity, { filter })` narrows the candidates by a site's
own visible rule first: it reads the raw entity.

### Routing

The convention is ADR 009 (inventory-app `docs/adr/009-site-addresses.md`),
applied by the router every website shares:

- hash history, with the language as the first segment of every address:
  `#/fr/item/ataifor-bowl-9fd48483`. The router's history
  (`createLanguageHistory`) adds it to every address it writes and removes it
  from every address it reads, so **routes, links and `legacyRoutes` are
  declared without it**. `/` and an address without a code (or with one the
  site doesn't offer) are negotiated and replaced; `?lang=xx` becomes
  `/xx/`. A route whose first segment is two letters or a parameter is
  refused;
- every route named, in kebab-case;
- a record is `/<singular section>/<ref>` (`/item/…`, `/partner/…`), a list the
  plural, a list under a record a path under it (`/partner/<ref>/items`), a
  search page's results `/<page>/results`;
- **a record's reference** is `<slug>-<short id>`: the slug of its name in
  the page's language, and the last 8 hexadecimal characters of its UUID
  (the first ones of a UUIDv7, a record created in the panel, are its
  creation time, shared by every record created in the same minute).
  A route declares its reference params and the entity each names,
  `meta: { refs: { id: 'items' } }` (`{ id: { entity, name: 'title' } }` when
  the name is another translated field). The router then finds the record by
  reference (a full UUID, the short id, any slug), replaces the address with
  the canonical one, writes the canonical reference into every link to the
  route, and hands a `props` function the full UUID. A view that reads the
  route itself calls `routeRecordId(route, 'id')`;
- the page and every filter travel in the query, never in the path, under one
  name each: `QUERY_ALIASES` lists the old names the router reads and
  replaces (`begin`/`start`/`since` → `from`, `end`/`until` → `to`,
  `searchlanguage` → `searchlang`); a site adds its own with
  `queryAliases` in its config, a route with `meta.queryAliases`. A filter
  that names a record (`QUERY_REFS`) carries its short id, which
  `useListQuery` reads back as the full UUID; a site (`queryRefs`) or a route
  (`meta.queryRefs`) sets a filter to null to keep its full UUID;
- an address of any site is built by `siteAddress({ site, path, query, lang })`
  and nowhere else; `findHandBuiltAddresses` (`/testing`) fails on a
  `${base}/#/…` or `'#/…'` written by hand;
- a legacy URL shape is a `legacyRoutes` entry, which only ever redirects:
  `{ path, resolve(params, route) }`, `resolve` answering the canonical
  location (`{ name, params }` or a path) or nothing, which is the not-found
  page. It may be async, so a website can load the entity it maps a legacy
  key through `backward_compatibility` with. A language the old address
  carries goes in the location's query as `lang`;
- an old address of the legacy site this one replaces, once its host points
  here, is a path the hash router never sees: see
  [Old addresses](#old-addresses-at-the-domain-switch);
- a route says what section it belongs to — `meta: { section: 'collection' }`
  — and a shell reads it with `useSection()` for the banner title or the
  active menu entry, instead of deriving it from the path;
- a `/:pathMatch(.*)*` catch-all lands on `NotFoundView` (`core.notFound.page`),
  or on the component `config.notFound` names;
- the router owns scrolling: back to where the visitor was when they come
  back through history, to the anchor the URL names, where it is when only
  the query of the same page changed, to the top otherwise. No shell and no
  view scrolls the window.

A site's tests read routes without the prefix (`router.currentRoute.value.path`
is `/item/…`); its addresses (`href`, `location.hash`) carry it.

```js
export default {
  extraViews: [
    { path: '/item/:id', name: 'item', component: () => import('./views/ItemSheet.vue'), props: true, meta: { entities: ['items'], refs: { id: 'items' } } },
  ],
  legacyRoutes: [
    {
      path: '/database-item/:uid(.*)/:language',
      async resolve({ uid }) {
        await loadEntities(['items'])
        const item = itemByUid.value.get(uid)
        return item ? { name: 'item', params: { id: item.id } } : null
      },
    },
  ],
}
```

### Old addresses at the domain switch

The router uses hash history, so an old address of the legacy site
(`https://books.museumwnf.org/book/5/en`) is a path it never sees, and a
static host has no file for it. Once the legacy host points at the new site:

1. the build adds a `404.html` that is the site itself:
   `defineViewerConfig({ ..., notFoundPage: true })`;
2. the site declares the host it replaces: `site.legacyHost`;
3. before the router starts, `createViewer` calls
   `openLegacyAddress(config.site)`: the address becomes
   `<base>#<route>`, the route `legacyAddressRoute()` gives (the same
   table `toNewSite()` names new addresses with), or the not-found page.

`legacyAddressRoute(href)` answers the new site's route of any legacy MWNF
address, or null. A site without `site.legacyHost` is unchanged.

A legacy book page (`books.museumwnf.org/book/5/en`) keeps its path as
the route (`/book/5/en`): viewer-core works out no book id from a legacy key.
The Publications site opens it from its own fixed list, declared in its
`legacyRoutes`, which is the rule for old addresses that name a record.

`legacyAddressTarget(href)` answers `{ slug, route }`: the new site and
its route. Both, and `LEGACY_SITES`, are also at
`@museumwnf/viewer-core/legacy-addresses`, a module with no Vue, so an
exporter can rewrite a data package's links with the same table.

### Views

Every website has three slots — the home page, a list page, a record page —
and this package renders each with a generic view unless the website names
another:

| Slot | Route | Generic view | Props | Renders |
| --- | --- | --- | --- | --- |
| `home` | `/` | `HomeView` | — | `siteName` + links to each configured entity list |
| `list` | `/<entity>` | `ListView` | `entity`, `pageSize` (default 20) | paginated record list (`?page=N`), links to details |
| `detail` | `/<entity>/:id` | `DetailView` | `entity`, `id` | one record; string fields rendered as markdown |
| — | `/:pathMatch(.*)*` | `NotFoundView` | — | `core.notFound.page` and a link home |

The generic views exist to look at a new dataset: they expose the data
package's shape, not the website's. A real website names its pages in
`config.views`, and the same route names — `home`, `<entity>-list`,
`<entity>-detail` — then render them. The composed views of
`@museumwnf/viewer-layout/views` (`HomeView`, `CatalogueResultsView`,
`RecordView`) are what a website names there: a landing page, a results
page and a record page built from the components of that package on the
composables of this one, driven by a spec the website declares. They live
in the layout package because they are made of its components, and this
package does not depend on it.

```js
import { CatalogueResultsView, HomeView, RecordView } from '@museumwnf/viewer-layout/views'

export default {
  features: { entities: ['items'] },
  views: { home: HomeView, list: CatalogueResultsView, detail: RecordView },
  home: { cards: [...], featured: { entity: 'items' } },
}
```

A website that registers its own component on the `home` name in
`extraViews`, or its own results and record routes, keeps it: `views` only
fills the slots the website leaves to the package. `resolveViews(config)`
answers the three components a configuration resolves to.

### Styles

`@museumwnf/viewer-core/styles/base.css` (auto-imported by `createViewer`): reset and
structural rules only. It consumes CSS custom properties and never defines brand values:

| Property | Default |
| --- | --- |
| `--vc-font-body` | `system-ui, sans-serif` |
| `--vc-line-height` | `1.5` |
| `--vc-color-background` | `transparent` |
| `--vc-color-text` | `inherit` |
| `--vc-content-width` | `60rem` |
| `--vc-content-padding` | `1.5rem` |
| `--vc-weight-label` | `600` |

## Data package contract

| File | Content |
| --- | --- |
| `manifest.json` | at least `{ "languages": ["en", ...] }` — every language any record carries. `site.languages`: the languages the website offers, in switcher order, `[{ "code": "fr", "label": "Français" }, …]`. `site.names`: the site's name per language, `{ "en": "…", "fr": "…" }`. A website reads nothing else from its package before it mounts. |
| `<entity>.json` | array of records; each record has an `id`, optional `title`/`name`, other fields free-form (strings may contain markdown) |
| `translations/<entity>.<lang>.json` | optional; object keyed by record `id`, each value the record's translated fields for `<lang>`. A file is simply absent when that entity has no translation in that language. |

## Testing a website

The package exports shared smoke-test helpers at @museumwnf/viewer-core/testing: mount a website, check its configuration, and verify that texts are rendered.

| Export | Use |
| --- | --- |
| mountSite(config, messages, hash) | Mount a website on a detached DOM node at a given hash (default '#/'); returns { app, host, router }. The router is ready and the app is mounted before the promise resolves. |
| checkRoutes(config, { names, legacyPaths }) | Verify every route has a name, no route is a catch-all, and expected names and legacy paths are present. Returns the list of problems found. |
| checkSectionMeta(config) | Verify every route has a meta.section string (used by the menu to highlight the current page). Returns the list of problems found. |
| checkTextsRendered(host, { namespaces }) | Match text keys in the rendered host against a regex like /\b(ns1\|ns2)\.[a-z]/i. Returns the list of namespaces found (empty if none). |
| defineViewerConfig({ dataPackage, inline, plugins, notFoundPage, root }) | Return the Vite config object every website shares: the @inventory-data alias, optimizeDeps to inline viewer packages, testTimeout of 60s, and the test environment. Exported from `@museumwnf/viewer-core/vite` for use in `vite.config.js` (separate entry because Vite's config loader runs under Node.js, which cannot parse `.vue` files; the `/testing` barrel reaches a `.vue` file). dataPackage is the npm package name; inline is an optional array of extra packages; plugins is the Vite plugins array (e.g. @vitejs/plugin-vue); root is the project root path (default `process.cwd()`), used to resolve the data package from the project root. notFoundPage (default false) adds the build's `404.html`, a copy of its `index.html`, for [old addresses](#old-addresses-at-the-domain-switch). |
| checkOfferedLanguages(config) | Check that the website offers only languages with content, in the declared order, with labels on the switcher. Returns the list of problems found. |

@museumwnf/viewer-core/testing is not imported by websites, only by their tests. A website test might be:

```js
import { checkOfferedLanguages, checkRoutes, checkSectionMeta, mountSite } from '@museumwnf/viewer-core/testing'
import config from '../src/dataset.config.js'
import { mergeMessages } from '@museumwnf/viewer-core'
import { catalogues } from '@museumwnf/viewer-i18n/gallery'
import ownTexts from '../locales/en.json'

const messages = mergeMessages(catalogues, { en: ownTexts })

describe('smoke test', () => {
  it('mounts and declares every route by name', async () => {
    const { app } = await mountSite(config, messages)
    expect(checkRoutes(config)).toEqual([])
    expect(checkSectionMeta(config)).toEqual([])
    expect(checkOfferedLanguages(config)).toEqual([])
    app.unmount()
  })
})
```

## Licence

This package is Content of the MWNF Website under the [MWNF legal
notice](https://www.museumwnf.org/about/legal-notice), which governs its use
(non-commercial, personal, educational and scientific use is permitted, with
attribution and mandatory reporting — see the notice for the full terms). The
notice text also ships in this package as `LICENSE.md`.

## Release procedure

1. Merge to `main` via PR (CI: tests + a downstream build of every website).
2. In the Actions tab, "Run workflow" on **Release** with the version `X.Y.Z`
   that `package.json` and `CHANGELOG.md` on `main` hold. It checks both, creates
   the tag `vX.Y.Z` and the GitHub Release (with that CHANGELOG section as its
   notes), publishes to npmjs through trusted publishing, then propagates the
   version to the websites. Publishing a GitHub Release by hand does the same.
   Never publish from a laptop.
3. Semver rules: **patch** = fix; **minor** = backward-compatible addition; **major** = breaking change (breaking = any change requiring an edit in a consuming website).

Websites receive a release through the propagation that follows it — see
[MAINTENANCE.md](https://github.com/museumwithnofrontiers/viewer-workflows/blob/main/MAINTENANCE.md)
in `viewer-workflows`.
