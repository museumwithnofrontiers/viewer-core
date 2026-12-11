## 5.2.0 (2026-12-11)

For a site that keeps its data files in its own repository (inventory-app M18, #3034: the global search, whose files no longer come from an npm package).

### Added

- **`defineViewerConfig({ dataDir })`**: the `@inventory-data` alias points to a folder of the site, resolved against `root` (default `process.cwd()`), instead of `node_modules/<dataPackage>`. Exactly one of `dataPackage` and `dataDir` is given; neither, or both, throws a `TypeError` that says so. Before, a missing `dataPackage` failed inside `path.join`.

## 5.1.0 (2026-12-10)

Found by the address crawl of every site (inventory-app M19 R3, #3063): the links a site does not build itself carried no language, and some named their record by its full UUID.

### Added

- **`siteLink(href)`**: a link to a page of one of the sites as ADR 009 writes it. It gives the link the visitor's language when it names none (an old `?lang=` becomes the prefix) and names the record by its short id where the route has its full UUID (`/item/<uuid>` → `/item/<short id>`). The query is left as written. Any other link is returned as it is: another host, `mailto:`, or an anchor in the page. For a data package's `url` and `item_url`, a configuration's link and a text's link. In a template or a computed it follows the visitor's language.

### Changed

- **A text's link to another of the sites** (`[Collection](https://museumwithnofrontiers.github.io/carpets/#/collection)`) gets the same treatment as one written as a route (`#/themes`): the visitor's language and the record's short id (`siteLink`). Before, only the route form was rewritten.

## 5.0.0 (2026-12-10)

M19, readable addresses on every site (inventory-app ADR 009, milestone #27): one address grammar, readable record references and the language in the path. A major version: every address a site writes changes, and the old ones redirect.

### Changed (breaking)

- **The language is the first segment of every address** (D1, D2): `#/fr/item/…`, single-language sites included (`#/en/`). The router's history (`createLanguageHistory`) adds and removes it, so routes, links and `legacyRoutes` stay declared without it, and `router.currentRoute.value.path` has no prefix. `/` and an address with no code, or one the site doesn't offer, are negotiated and replaced; `?lang=xx` becomes `/xx/`; the switcher changes only the prefix. `connectLanguageToRouter` needs the router of `createViewerRouter`. A route whose first segment is two letters or a parameter is refused.
- **Record references** (B1): a route declares `meta: { refs: { id: '<entity>' } }`; the router finds the record by `<slug>-<short id>`, the short id (the last 8 hexadecimal characters of its UUID: the first ones of a UUIDv7, a record created in the panel, are its creation time) or the full UUID, replaces the address with the canonical reference (the slug in the address's language), writes it into every link to the route, and hands `props` functions the full UUID. The generic `<entity>-detail` routes declare it. A view that reads `route.params` itself calls `routeRecordId(route)`.
- **One name per filter** (A5): the router reads `begin`, `start`, `since` as `from`, `end`, `until` as `to`, `searchlanguage` as `searchlang`, and replaces the address. The DXA timeline specs, `useCatalogueResults`' default date keys and `timelineLinkFor`'s default keys are `from`/`to`.
- **A filter that names a record carries its short id** (B3): `partner`, `dynasty`, `exhibition`, `theme`, `chapter`, `tags` (`QUERY_REFS`). The router shortens a full UUID; `useListQuery` reads the short id back as the full UUID, so a control's options keep their UUIDs. A site (`queryRefs`) or a route (`meta.queryRefs`) sets one to null to keep the full UUID (the global search, whose index filters on it).
- **`globalSearchUrl`**: the language is the prefix, and this site's slug is `source` (it was `from`, now the date bound).
- **`myCollectionAddUrl`**: `#/<lang>/add?site=&id=` (the language is the prefix).
- **`legacyAddressTarget` / `toNewSite`**: a partner, a trail and an itinerary are named by their short id; an exhibition's language becomes the prefix.
- **`mountSite`** (`/testing`) waits for the browser's report of the address it sets before the router starts.

### Added

- **`siteAddress({ site, path, query, lang, base })`**: the one builder of every address of every site (A2), with `siteBase`, `buildAddress` (no Vue, for an exporter) and `parseSiteAddress`. `siblingSiteUrl`, `sourceUrl`, `globalSearchUrl`, `myCollectionAddUrl` and `openLegacyAddress` go through it. The hosting move (#3065) changes it, not the sites.
- **A text's link to a page of the site** (`[here](#/themes)`, in viewer-i18n's texts or a record) is written in the language the visitor reads, `#/fr/themes`, by the one Markdown pipeline; it follows a switch of language. A link that names its language, or leads to another site, is left alone.
- **`requestedLanguage(router)`**: the code the address asked for before the website negotiated it, for a page whose content has a language of its own (My Collection's add link).
- **`localAddress({ path, query })`**: a same-site `#/<lang>/…` link for a plain `href`; the address language is reactive, so a computed address follows the visitor switching language.
- **`checkRoutes`** and **`checkSectionMeta`** (`/testing`) accept a redirect record (an old address) without a name or a section.
- **`findHandBuiltAddresses(sources)`** (`/testing`): fails on a `${base}/#/…` or `'#/…'` address written by hand; viewer-core runs it on itself.
- **`recordRef`, `slugify`, `shortId`, `parseRef`, `findByRef`, `sharedShortIds`**, and `findRecord`, `resolveRef`, `canonicalRef`, `recordName` against the installed package.
- **`legacyAddressUrl(href, { parent, lang })`** (`/legacy-addresses`): the new address of a legacy one, as the exporters write it.
- **`QUERY_ALIASES`, `QUERY_REFS`, `canonicalQuery`, `resolveQueryRef`, `queryValue`**; a site's `queryAliases` and `queryRefs`, a route's `meta.queryAliases`.

### Migrating a site

1. Declare `meta.refs` on every record route (`/item/:id` → `refs: { id: 'items' }`).
2. Read a record id from the route through the route's `props` or `routeRecordId`, never `route.params.id` compared with a UUID.
3. Write filters under the ADR's names (`from`/`to`), and every cross-site address with `siteAddress`; run `findHandBuiltAddresses` over the site's source in its tests.
4. Tests: `router.currentRoute.value.path` is unchanged; `location.hash` and `href`s carry `/<lang>`.

## 4.1.0 (2026-12-09)

My Collection (inventory-app #2427): the replacement for legacy's "Add to My Collection", a site of its own that keeps a visitor's collections in their browser.

### Added

- **`myCollectionAddUrl(record, site, lang)`**: `<mwnfLinks.myCollection>#/add?site=<slug>&id=<uuid>&lang=<code>`, the reference only; null for anything that is not a UUID, a slug and a two-letter code.
- **`myCollectionEnabled(config)`** and **`useMyCollection()`**: a site opts in with `features: { myCollection: true }`, off by default.

### Changed

- **`mwnfLinks.myCollection`** is `https://museumwithnofrontiers.github.io/my-collection/`, no longer legacy's `mycollection/index.php`. It is the only place the address is written; it moves to the final domain at the cutover.

## 4.0.0 (2026-12-08)

V5/OA3: nothing rewrites a drawn link at run time any more. The exported data already link to the new sites (inventory-app's exporters), and the sweep of every site's own files (41 site text PRs, viewer-i18n 7.2.1) left no old MWNF address that has a new page.

### Removed

- **`watchNewSiteLinks`**: the observer `createViewer` started on mount, which gave every drawn anchor whose address was a legacy site's the new site's address. No site, viewer-layout or inventory-app tool imports it.
- **The Markdown link rewrite** in `md` and its line-keeping variants: a text's link is drawn as written.

### Changed

- **`mwnfLinks`**: `galleries`, `islamicArt`, `baroqueArt` and `sharingHistory` are the new sites (`https://museumwithnofrontiers.github.io/<slug>`, no trailing slash), which the page chrome links to directly; the portal's addresses stay legacy until the cutover. A route on one is `${mwnfLinks.galleries}/#/list` (viewer-layout 3.104.0).

### Kept

- **`toNewSite`**, `legacyAddressTarget`, `legacyAddressRoute`: the exporters write the new addresses with them; **`openLegacyAddress`** still opens an old address that reaches a site.

## 3.1.0 (2026-12-07)

Pass 12 (item 2): Sharing History's old database page has a new address.

### Added

- **`legacyAddressTarget`**: `sharinghistory.museumwnf.org/database.php` → Sharing History's `/database` (the global database search), as Islamic Art's and Baroque Art's. Every package's project "related database" link names it; inventory-app's exporters write the new address.

## 3.0.0 (2026-12-07)

Pass 12 (LK, V14): the last exports built for legacy keys go, in a major version. No site, viewer-layout or inventory-app tool imports them.

### Removed

- **`useLegacySearch`**: the standalone sites' legacy Database search (Decision D3). Every site searches through the global database search (viewer-layout's `StandaloneGlobalDatabaseSearch`); nothing called it.
- **`legacyRecordId`** is no longer exported. It derived a record id from a legacy key; only the old-address rewrite (`toNewSite`, `legacyAddressRoute`) still uses it inside viewer-core, until the importer resolves the old links in the data (inventory-app item 2, V5/OA3).

### Changed

- **`collate`** moves to `src/catalogue/collate.js`; still exported from the package root, unchanged (viewer-layout's glossary spelling search calls it).
- **`picturesInLanguage`** (W21): unchanged. Its comment now states the rule: every family whose legacy kept pictures per language ships `languages` (Baroque Art included); Explore and Travels ship none, and every picture shows.

## 2.39.0 (2026-12-07)

Pass 10 (LK, V14, N14): the dead legacy-key decoders are removed; the overall MWNF Database link opens the global search (OD). No site, dxa-gallery or inventory-app tool imports them; viewer-layout 3.100.0 drops its last fallback to the gallery ones.

### Removed

- **`@museumwnf/viewer-core/legacy`**: the entry point and its five exports — `partnerKey`, `partnerFromKey`, `itemFromUidPath` (they decoded `backward_compatibility`) and `itemIdFromLegacyPaths`, `partnerIdFromLegacyPaths` (their only caller was the gallery loader below).
- **`useGalleryData`**: `loadLegacyPaths()`, `itemFromUidPath` and `partnerFromKey`; the gallery data layer no longer loads `legacy_paths.json`. Every gallery site resolves an old address from its own fixed list (`galleryConfig({ legacyPaths })`, viewer-layout 3.100.0 no longer falls back to them).
- **`useExhibitionData().countryByCode`**: the map is no longer returned (no caller). `countryLabelFromCode` stays: viewer-layout's exhibition RelatedContent (a link's `entity_country`) and TimelineGallery (the timeline's country) still call it.

### Changed

- **`mwnfLinks.overallDatabase`** (pass 10, OD) is the global search (`GLOBAL_SEARCH_URL`), not legacy's `www.museumwnf.org/database_searchform.php`: the galleries' and exhibitions' item sheets link "Overall MWNF Database" there.

## 2.38.0 (2026-12-06)

DXA exhibitions pass 8: an old collection link with a legacy country code resolves.

### Fixed

- **`useExhibitionCollection`**'s country facet has a `canonical`, as the galleries' has. An old `?country=uk` becomes the ISO code the facet carries through `countryIdForCode`, which reads the site's `legacyPaths.countries`, and the filter summary names the country. Before, a legacy code that is not the ISO one matched nothing.

## 2.37.0 (2026-12-06)

DXA galleries pass 8: the gallery data layer reads no legacy key, order or host; old addresses resolve through each site's own fixed lists.

### Changed

- **Gallery items and partners from old paths** (W1r): `itemFromUidPath` and `partnerFromKey` read only the site's `legacyPaths`; the record's legacy key is no longer read.
- **`siblingUrl`** (galleries): the sibling's `url` only; the legacy-host fallback is removed.
- **Gallery list order**: `sort_key` only; the legacy order key is no longer compared.
- **`countryUrlCode` / `countryIdForCode`** (W1r): the URL carries the ISO code only; an old link's non-ISO legacy code (`uk`, `ua`…) resolves through the site's new fixed list `legacyPaths.countries` (`{ <legacy code>: <country id> }`). The built-in legacy-to-ISO table is removed.
- **Item timeline** (N10): an item's detail shows its timeline slice only for the site's own country, and only when that country's chronology has events in the item's dates.

## 2.36.0 (2026-12-06)

DXA exhibitions pass 8: the exhibition data layer and the shared country codes no longer read a record's `backward_compatibility` (Inventory Principles: no logic reads it).

### Changed

- **`isInstitution(partner)`** (V11): a partner typed `institution` whose own project is not published on Sharing History (`manifest.projects[own_project.id].home_site`), not the partner's legacy key prefix. Same result on every published exhibition package (392 partners, 0 differences). New export `isMonumentOwner(partner, manifest)` from `@museumwnf/viewer-core/dxa`, the same rule.
- **`isExploreRecord(item)`** (V13): a record with no `project_id`, not the item's legacy key.
- **`projectHomeSite(item)` replaces `projectCode(item)`** (V13): the site the record's project is published on, from the manifest. The exhibition sheet's "Architect(s) / Masterbuilder(s)" row reads it (`islamicart`, as ISL and EPM did).
- **`siblingUrl`** links only the address the package ships (`url`, every exhibition package since inventory-app pass 6); the legacy-host fallback is removed.
- **`useLegacyCountryCodes`** (V12, W1r; galleries and exhibitions): a timeline's country is its `country_id` through countries.json (every package lists each timeline country with `iso_code`); the timeline's legacy key is no longer parsed.
## 2.35.0 (2026-12-06)

### Added

- **`globalSearch: { site: true }`** (search pass 8, Baroque Art S24): the link to the global search also carries the site's own slug as `site`, so the search starts narrowed to the site's items, as legacy's Database search did; a visitor widens it on the search site. With or without `url`. Additive: `true` and `{ url }` link as before.

## 2.34.0 (2026-12-06)

### Changed

- **A legacy book page keeps its address** (Publications pass 8, B3b). `toNewSite`, `legacyAddressRoute` and `openLegacyAddress` send `books.museumwnf.org/book/<n>/<language>` to the Publications site as the route `/book/<n>/<language>`, no longer as `/publication/<id>` with the id worked out from the legacy key `mwnf3:bookbase:<n>` (`legacyRecordId`). The Publications site opens it from its own fixed list (its `legacyRoutes`, publications#39). A link to a book from any other site goes to the same page as before. Categories and the search are unchanged.

## 2.33.0 (2026-12-06)

### Changed

- **Exhibition tag facets are keyed by the tag's id** (DXA exhibitions pass 6, as the galleries in 2.32.0): `useExhibitionCollection`'s type, material, artist, dynasty and subject facets carry `tag.id` in the URL; the tag's `legacy_tag_id` is no longer read. A legacy value in an old link (`?type=42`) is read through the site's own fixed list, `useSiteConfig().legacyPaths.tags` (viewer-layout `exhibitionConfig({ legacyPaths })`), as the facet's `canonical`; without a list it filters nothing. New `tagId` / `tagLabel` helpers; `tagLabelForLegacy` stays as a deprecated alias of `tagLabel`. A dxa-exhibition package may stop shipping `legacy_tag_id`.

## 2.32.0 (2026-12-05)

### Changed

- **Gallery tag facets are keyed by the tag's id** (pass 6, N6): `useGalleryCollection`'s type, material, artist, dynasty and subject facets carry `tag.id` in the URL, not `legacy_tag_id`. A legacy value in an old link (`?material=material_1a53`) is read through the site's own fixed list, `useSiteConfig().legacyPaths.tags` (viewer-layout `galleryConfig({ legacyPaths })`), as the facet's `canonical`; without a list it filters nothing. `tagIdForLegacy` / `tagLabelForLegacy` become `tagId` / `tagLabel`. A package may stop shipping `legacy_tag_id`.

## 2.31.0 (2026-12-05)

Additive: a package without the new fields reads as before.

### Added

- **Exhibition sites read pass 6 fields from the package** (inventory-app pass 6, dxa-exhibition packages), as the galleries do:
  - `notice`: `useExhibitionItemDetail`'s notice reads the record's flag when it is a boolean, else the site's `noticeProjects`.
  - `iso_code`: `useExhibitionCollection`'s country facet carries the lowercased ISO code when the country has one (`countryUrlCode`), else the legacy code; `countryIdForCode` resolves both, so a link with a legacy code still opens.
  - sibling `url`: `useExhibitionData().siblingUrl()` links to the address the package ships, and falls back to the legacy host only for an older package.

## 2.30.0 (2026-12-05)

Additive: no site changes behaviour.

### Added

- **Whole-record language fallback** (pass 6, S12/S13):
  - `inLanguage(map, lang, fallbackLang = 'en')` and `pickInLanguage` (→ `{ value, language }`) for language-keyed maps: one value, whole, in `lang`, else `fallbackLang`, else the map's first non-empty value. From `@museumwnf/viewer-core` and `@museumwnf/viewer-core/i18n`.
  - `trRecord(entity, id, lang, fallbackLang = 'en')` on `useDataPackage()`: `{ fields, language }`, the whole row `tr` chooses plus the language it is in.

### Deprecated

- `trFields`: it mixes languages inside one record. Use `tr` or `trRecord`; it is removed once Explore has moved off it.

## 2.29.0 (2026-12-05)

Additive: a package without the new fields reads as before.

### Added

- **Gallery sites read pass 3 fields from the package** (inventory-app pass 3, dxa-gallery packages):
  - `legacy_paths.json`: `useGalleryData().loadLegacyPaths()` loads it when the package has it; `itemFromUidPath` and `partnerFromKey` then look a legacy address up there and no longer read `backward_compatibility`. Pure helpers `itemIdFromLegacyPaths` and `partnerIdFromLegacyPaths` in `@museumwnf/viewer-core/legacy`.
  - `sort_key`: `legacyOrder` breaks a tie by it when both records carry one, else by the legacy key.
  - `notice`: the item sheet's notice reads the record's flag when it is a boolean, else the site's `noticeProjects`.

## 2.28.0 (2026-12-05)

Additive: no site changes behaviour.

### Added

- **`@museumwnf/viewer-core/legacy-addresses`**: the legacy MWNF address table (`LEGACY_SITES`, `legacyAddressRoute`) in a module with no Vue, router or DOM, so an exporter imports it in plain Node and ships a data package's links already on the new sites. `legacySites.js` re-exports it; `toNewSite` and `watchNewSiteLinks` draw links through the same table as before.
- **`legacyAddressTarget(href)`**: `{ slug, route }` for a legacy address, the new site and its route (`legacyAddressRoute` is its route).
- **`trFields(entity, id, lang, fallbackLang = 'en')`** on `useDataPackage()`: one record's translated fields, each field the row lacks (empty or null) taken from `fallbackLang`. `tr` keeps its whole-row fallback.

## 2.27.0 (2026-12-05)

Additive: a site that sets none of the new options is unchanged.

### Added

- **Old addresses at the domain switch.** A site declares the legacy host it replaces (`site.legacyHost`, e.g. `books.museumwnf.org`). Once that host points at the site, an old address (`/book/5/en`) opens the page it names: `createViewer` calls `openLegacyAddress(config.site)` before the router starts, which turns the path into `<base>#<route>`, or the not-found page when it names nothing. `defineViewerConfig({ notFoundPage: true })` adds the build's `404.html` (a copy of `index.html`), so a static host serves the site for such an address.
- **`legacyAddressRoute(href)`**: the new site's route of a legacy MWNF address, from the table `toNewSite()` already rewrites links with; null when it names nothing.
- **`mwnfPortalPages`**: the portal pages a site's footer links to (chronology, support, volunteers, honorary committee, commemoration, press lounge, language policy, League of Arab States, cafeteria, partner list), in one place. `mwnfLinks` is unchanged.

## 2.26.0 (2026-12-05)

### Added

- **Legacy language codes select their ISO language.** `negotiateLanguage` (and so every multilingual site's `?lang=`) reads legacy MWNF's `se`, `ch` and `si` as `sv`, `zh` and `sl` when the site offers the ISO code and not the legacy one. An old address with `?lang=se`, or a choice remembered before a site switched to `sv`, opens in Swedish instead of falling back; the address is then rewritten to `?lang=sv`. A site that still offers `se` itself reads exactly as before.
- **`LEGACY_LANGUAGE_CODES`**: the three legacy codes and their ISO 639-1 codes, the one table `toNewSite()` and `negotiateLanguage` share.

## 2.25.2 (2026-12-04)

### Fixed

- **A gallery link with a legacy country code** (`?country=uk`) now also shows the country: the results summary line names it and the country dropdown has it selected. `useCatalogueResults` writes a facet's `canonical()` value into `filters` as soon as the facet can read it, so every control and summary bound to `filters` sees the code the records carry.

## 2.25.1 (2026-12-04)

### Fixed

- **A gallery link with a legacy country code** (`?country=uk`, `?country=pa`) filters the collection again: since 2.25.0 the facet values are the ISO codes a pass-1 package ships (`gb`, `ps`), and the legacy code matched nothing. The country facet reads the code from the URL through `countryIdForCode`. Where a legacy code is another country's ISO code (`ua`: legacy's United Arab Emirates, ISO's Ukraine), the ISO reading wins.

### Added

- **`canonical(value)`** on a `useCatalogueResults` facet: turns the value the URL carries into the one the records carry before filtering. Optional; a facet without it filters as before.

## 2.25.0 (2026-12-04)

Gallery sites read two values the gallery package now ships ready, instead of working them out from legacy data (inventory-app pass 1). Additive: an older package reads exactly as before.

### Added

- **`countryUrlCode(country)`**: the code a country stands for in a gallery URL (the country facet, the timeline). It is the package's `iso_code` (ISO 3166-1 alpha-2, derived from the inventory's ISO-3 id), lowercased, else the legacy `code`. `countryIdForCode` resolves both, so a link shared with a legacy code still works.

### Changed

- **`useGalleryData().siblingUrl()`** links a sibling gallery to the `url` its package entry carries, and falls back to the legacy host only for an older package.

## 2.24.1 (2026-12-01)

The platform keys every language on ISO 639-1 (inventory-app#2837, viewer-i18n 7.0.0); legacy links still wrote MWNF's own codes.

### Fixed

- **`toNewSite()`** gives a legacy address's language as ISO 639-1: an exhibition's `/se/`, `/ch/` and `/si/` land on `?lang=sv`, `?lang=zh` and `?lang=sl`, and so does the language of a Travels trail or itinerary. The other legacy codes were ISO already.

## 2.24.0 (2026-12-01)

An exhibition site built from the inventory's own data (inventory-app#2727, plan step 4). Its package follows the same exhibition contract with no legacy key, and the site's own choices live in its config. Additive: a legacy site and its package read exactly as before.

### Added

- **`isSiteTimeline(row)`**: a `timelines.json` row with `source: 'site'` is the site's own chronology, as legacy's `thg_local` is. The exhibition timeline and `useTimelineEvents` read both.
- **The site's own timeline choice**: `useExhibitionTimeline` reads `exhibition.timeline` from the site's config (`'site'`, `'country'` or `false`) before the package's `has_timeline`/`has_country_timeline`.
- **The site's own hidden partners**: `useExhibitionData` reads `exhibition.hiddenPartners` from the site's config before the package's `hidden_partner_ids`.

### Changed

- **Tag facets** of an exhibition key on the tag's own `id` when it has no `legacy_tag_id`. A legacy tag still keys on its legacy id, so legacy links still resolve.

## 2.23.1 (2026-11-13)

Two legacy addresses that stayed on legacy now go to the new Discover Islamic Art site. Pascal found the first on the Publications site.

### Fixed

- **`toNewSite()`** sends `islamicart.museumwnf.org/exhibitions/ISL/`, legacy's list of the virtual exhibitions, to `/exhibitions`. A book's text links to it.
- **`toNewSite()`** sends `pm_partner.php?id=<partner>;<country>&type=museum|institution` to `/partner/<id>`. The id is the importer's (`mwnf3:museums:…` or `mwnf3:institutions:…`). The Travels trails' starting points link to these pages.

With this release, the only addresses in publications-data and travels-data that still stay on legacy are the legal notice and a PDF on images.museumwnf.org. Both belong to the portal, which has no new site yet.

## 2.23.0 (2026-11-13)

The link to the global search (inventory-app M15, ADR 005), off by default: no site changes until it sets `globalSearch`.

### Added

- **`globalSearch`** in `dataset.config.js`: `true` for the search site at `GLOBAL_SEARCH_URL` (`https://museumwithnofrontiers.github.io/search/`), or `{ url }` for another https address.
- **`globalSearchUrl({ q, lang })`**: `<search>/#/?q=…&lang=…&from=<this site>`, the text escaped, the language kept only when it is a code, and nothing taken from content. Null unless the site opted in.
- **`useGlobalSearch()`**: `{ enabled, url(q, lang) }`, for viewer-layout's search box.
- **`siteSlug()`** and the optional `site.slug`: the site's slug, else the last segment of `site.origin`.

## 2.22.0 (2026-11-13)

Links to legacy books.museumwnf.org and to legacy's Exhibition Trails go to the new Publications and Travels sites (inventory-app#2544). Nothing else a site does changes.

### Added

- **`LEGACY_SITES`**: books.museumwnf.org (the `publications` site) and travels.museumwnf.org (the `travels` site).
- **`toNewSite()`** sends legacy book-client's pages to the Publications site: `/book/<id>/<language>` to `/publication/<id>/<language>`, the book found by its legacy key `mwnf3:bookbase:<id>`; `/category/<name>/<page>` to `/category/<name>?page=<page>`; `/results` with its title, author, ISBN and language. And legacy's Exhibition Trails pages to the Travels site: `travel_et_home.php` to `/`, `travel_et_trail.php?cid=<country>` to `/trails?country=<country id>` (`?tid=<project>` to `?project=<project>`), `travel_et_trailDetail.php?id=<project>;<country>;<number>;<language>&fl=<tab>` to `/trail/<id>?tab=<tab>&lang=<language>`, `travel_et_itenary.php?id=…&fl=<tab>` to `/itinerary/<id>?tab=<tab>&lang=<language>`. A tab the new page has not (`reltou`), the sign-up page, and the rest of the travels host (the tours, the booking form) stay on legacy.
- **`legacyRecordId(entity, key)`**: the inventory id the importer gives a legacy record, the UUIDv5 of `<entity>:<key, lowercased>` in its frozen namespace (inventory-app `scripts/importer/src/utils/deterministic-uuid.ts`), computed synchronously so a link is rewritten as it is drawn.

## 2.21.0 (2026-11-12)

Helpers that let the sites drop code each of them copies, from the shared-code review (inventory-app `tmp/shared-code-review-2026-11`). Nothing a site does today changes.

### Added

- **`createStandardViewer(config, { dictionary, ownMessages })`**: the options as the second argument. The three-argument form, with a shell or `undefined` second, still works.
- **`textsByLanguage(import.meta.glob('../locales/*.json', { eager: true }))`**: a site's own texts by language, the loop every `main.js` wrote by hand.
- **`useCatalogueResults(spec, { entity })`**: the results engine of viewer-layout's `CatalogueResultsView` (filters and page from the URL, facets, dates, order, pages, rows, summary), callable by a page of another shape.
- **`checkChromeSources(sources)`** (`@museumwnf/viewer-core/testing`): every chrome file a site's SOURCES.json lists is there byte for byte, and nothing else is; one line per problem.

## 2.20.0 (2026-11-09)

An exhibition's partners and "Timeline for this item" as the updated Hijaz Railway demo shows them (museumwithnofrontiers/inventory-app#2491).

### Changed

- **"Timeline for this item"** looks for events in the item's own years and shows them, as legacy's sheet did; only "search this period" rounds them out to centuries. An item dated 1985–2026 no longer draws the link from an event of the 20th century outside those years.
- **An exhibition's own chronology** (`useTimelineEvents({ scope: 'local' })`) finds events by legacy's `/thg/timeline` rule, inclusive at both ends: an event ending the year a search begins, or beginning the year it ends, is in it. The country chronology keeps `class.hcr.inc.php`'s strict rule.
- **An exhibition partner with no text in any language** (an empty `languages`) is hidden, as `hidden_partner_ids` hides one: legacy lists no such partner, nor serves its page. A partner row with no `languages` field stays.

### Added

- **`touchesRange(event, begin, end)`**: the inclusive rule above.

## 2.19.0 (2026-11-09)

An exhibition's partners and item sheet as legacy's demo shows them since MWNF-621 (museumwithnofrontiers/inventory-app#2491). Its monument sheet, period of activity and timeline link are the same on legacy's live exhibitions.

### Changed

- **An exhibition's partner routes**: only a record of legacy's mwnf3 institutions table opens the institution pages (`institution`, `institution-monuments`). A Sharing History partner opens the partner pages, whatever it holds, though the package types one holding monuments as an institution: legacy's `/partners` lists every owner once and its client keys the institution pages on that table.
- **An exhibition's item sheet** prints a monument as legacy's: "Name of Monument", "Other name of the Monument", "Responsible institution" (the row's own text) instead of the holding museum, "Date of Monument", the architects ("Architect(s) / Masterbuilder(s)" for a Discover Islamic Art or Explore record, "Artists" otherwise), "Denomination / Type of Monument", "Patrons", "History", "How Monument was dated" and "Additional copyright information". The monument-only labels are `sheet.dxa.*` entries (`@museumwnf/viewer-i18n` 6.16.0). An object's "How date and origin were established" now comes before "How Object was obtained", as legacy's.
- **"Timeline for this item"** follows legacy's sheet, which asked the exhibition's own chronology whatever its timeline flags said: it is drawn for an exhibition with a chronology of its own and both flags off, and withheld when no event falls in the item's period.

### Added

- **`artistLine(..., { style: 'line' })`** prints the artist's period of activity (`period_activity`) on a line of its own under the life data, as legacy's DXA sheets.
- **An exhibition's `projectCode(item)`**: the record's project by its legacy code, from `manifest.projects[...].backward_compatibility`; '' for a package that does not carry it.
## 2.18.0 (2026-11-07)

Links to the new sites, not to legacy (museumwithnofrontiers/inventory-app#2482).

### Added

- **`toNewSite(href)`**: a legacy MWNF address of a site that has a new one, on the new site.
  - From `LEGACY_SITES`, the estate's legacy addresses: a gallery, Explore, the galleries hub and the three products by host, legacy's own domains included; an exhibition by its host and segment; a mini-site by its page.
  - A gallery, Explore and the hub keep their path, which their legacy redirects already land.
  - An exhibition drops its own segment and keeps the language as `?lang=`.
  - A mini-site opens on its home.
  - A product's page goes to its new route (`database.php` → `/database`, `pm_partner_list.php?type=museum` → `/partners/results?type=museum`, `about_team.php` → `/about/team`, …). A page with no counterpart stays on legacy.
  - Every other address is returned as it is, and so is every address on a site that declares no `site.origin`.
- **`watchNewSiteLinks(root)`**: keeps every anchor under `root` on the new sites, as it is drawn or re-addressed. `createViewer` starts it on `document.body` when the app mounts, so components, texts and a site's own markup all follow it.
- **`withScheme(address)`**: a host as legacy stored it, with its scheme.

### Changed

- **Every Markdown link** to such an address goes to the new site. The texts stay as imported.
- **`siblingUrl()`** (galleries and exhibitions) gives a sibling's new site, and a bare host its scheme.

## 2.17.0 (2026-11-05)

Part of the galleries' item sheet (museumwithnofrontiers/inventory-app#2423).

### Added

- **`projectLinks(manifest, id).homeSite`** (and `useProjects().links`): the
  slug of the site home to the project's records, from the data package's
  `manifest.projects[id].home_site` (inventory-app#2477); `null` when the
  package has none.
- **`siblingSiteUrl(slug, path)`**: the address of a router path on the
  sibling site `slug`, every site being deployed one path segment under a
  common parent: this site's `site.origin` with its last segment swapped.
  Null without an origin or a slug.
## 2.16.0 (2026-11-05)

Part of the galleries' text pages (museumwithnofrontiers/inventory-app#2423).

### Added

- **`renderBlock(text, { blankLines: true })`, and `I18nText`'s
  `blank-lines`**, keep the number of blank lines between two blocks: each
  one is a `<br>`. Legacy's text pages were HTML, and a gallery's Credits put
  two blank lines where it put one elsewhere; Markdown reads any run of blank
  lines as one paragraph break. Off by default: every other text renders as
  before.
- **`withEraWords(t, words)`** reads a family's own era words in place of
  `catalogue.era.*`; **`GALLERY_ERA_WORDS`** (`/dxa`) are the galleries':
  "A.D." and "B.C." (`gallery.era.ad`, `gallery.era.bc`, viewer-i18n 6.6.0),
  as legacy's galleries printed them where every other site prints "AD"
  and "BC". The gallery timeline's year lists and summary and the item
  sheet's timeline read them, and the timeline spec carries them as
  `eraWords` for the views that print years.
- **`sortChronological`'s `tiebreak`**: the order of two records of the same
  year. The galleries' is `legacyOrder` (`useGalleryCollection`): dxa-api's
  `ORDER BY startDate, countryName, partnerName`, then the legacy key, its
  numbers as numbers, which is the order legacy's table returned them in.
- **`GALLERY_PAGE_SIZE`** (`/dxa`, 20): dxa-api's own page size, which
  legacy's galleries showed. The gallery specs keep `PAGE_SIZE` (9);
  viewer-layout 3.60.0's gallery pages apply twenty and `legacyOrder`, with
  the smoke suite that counts them.
- **A gallery tile carries its card's lines one by one** (`date`, `partner`,
  `place`, `project`) beside `meta`, for legacy's ObjectGrid card.

### Changed

- **A partner's objects page** prints no count, as legacy's did not.

## 2.15.0 (2026-11-02)

Part of the Baroque Art search (museumwithnofrontiers/inventory-app#2418).

### Added

- **`useLegacySearch` hands its `fields` and `score` functions the
  translation's language**, as a last argument: a field can read a related
  record's text in the same language, as legacy's joins did (Discover
  Baroque Art's monuments matched through their special features).

### Fixed

- **The tests run on Node 26**, now the LTS the CI installs: Node's own
  `localStorage` hid jsdom's, and 24 tests failed. The test runner turns
  Node's Web Storage off, and so does `defineViewerConfig` for every
  website's tests (two websites' tests cleared it).

## 2.14.0 (2026-11-02)

Part of the Baroque Art item sheet (museumwithnofrontiers/inventory-app#2417).

### Added

- **`tIn(language, key)`** beside `t` on `createI18n`/`useI18n`: a text in a
  language of the caller's choosing, English where it has none. The
  standalone sites' sheets print their labels in the record's language,
  as legacy's `db_GetTERM` did, whatever language the site is read in.

## 2.13.0 (2026-11-01)

Part of the Islamic Art search (museumwithnofrontiers/inventory-app#2415).

### Added

- **`useLegacySearch`**: the standalone sites' Database search as legacy's
  `database_results.php` ran it (decision D3). Up to four keyword rows
  joined by AND/OR, each a substring of what its field searches, compared as
  `utf8_general_ci` did (`collate`: no case, no accents on a Latin letter,
  dotless ı as i; an Arabic vowel sign or hamza still counts).
  With no search language a record matches through any one of its
  translations, every row within that same translation. A word naming a
  country in any of its names finds that country's records in the
  `countryFields`; a glossary term searches its spellings in the language
  the site is read in, in the `glossaryFields`. A site's `score` gives
  legacy's relevance; matches come most relevant first, then by start date,
  an undated record first. `useFieldSearch` is unchanged.

## 2.12.0 (2026-11-01)

Part of the Islamic Art item sheet, results and entrances (museumwithnofrontiers/inventory-app#2414).

### Fixed

- The field search's language is the query's `searchlanguage`
  (`SEARCH_LANGUAGE_KEY`, legacy's own name), no longer `lang`. `lang`
  carries the language the website is read in, so every search was narrowed
  to the visitor's display language ("Search language: FR" for a French
  visitor), where legacy searched every language unless one was picked. A
  results spec lists `searchlanguage` in its `keys` in place of `lang`.

## 2.11.0 (2026-11-01)

Part of the Islamic Art item sheet, results and entrances (museumwithnofrontiers/inventory-app#2414).

### Changed

- Displayed data follows the display language, reference data included. The
  catalogue layer (`useCatalogueData`, `useCatalogue`) read every list, label
  and fallback in English. `tr` and the labels now read the language the
  website is shown in, and fall back to English record by record. A row
  (`itemRow`) shows its item in the display language when the item has text
  there, otherwise in English. Its country, dynasties and partner are named
  in that same language, as legacy's lists did: on legacy's French
  Permanent Collection an object with no French text reads "Turin, Italy",
  the others "Rome, Italie". The glossary binding reads the display language too.
- `loadEnglish()` also loads the display language for the eager entities,
  and loads it again whenever the language changes.

### Added

- `displayLanguage` (read-only) and `bindDisplayLanguage(locale)`.
  `createViewer` binds the application's locale, so code built outside a
  component (a site's `data.js`) reads it.
- `languageOf(entity, id)`: the language a record is shown in.
- `labelOf(entity, id, { lang })`, `countryLabel(id, lang)`,
  `partnerLabel(id, lang)`, `dynastyLabel(id, lang)`: a name in the language
  of the record it stands next to. `itemRow` passes that language to a meta
  function as its third argument.
- `useCatalogueData({ followDisplayLanguage: false })` keeps the old
  English-first reading.

### Unchanged (`/dxa`)

- The gallery and exhibition layers pass `followDisplayLanguage: false`.
  They stay English-first until their pages are checked against legacy in
  other languages.

## 2.10.0 (2026-10-25)

Part of the legacy-parity check of 2026-10-25 (museumwithnofrontiers/inventory-app#2338).

### Added

- `creditLine(names)`: a credit line from a package's `credit_names[role]`,
  each person as the galleries' sheet printed them, "Firstname LASTNAME", or
  as written for a spelling of its own (`{ name }`).
- `picturesInLanguage(pictures, language)`: the pictures with a row in the
  page's language (a package's per-picture `languages`); every picture for a
  package that carries none.

### Changed (`/dxa`)

- The gallery and exhibition item sheets list only the pictures with a row in
  the sheet's language, and declare `creditNames: true`, so the layout prints
  each credited person as dxa-api did.

### Changed

- No text is code. The Markdown pipeline no longer reads code spans, indented
  code blocks or fenced code blocks: a backtick prints as the character it is,
  and an indented line stays a line of its paragraph. Legacy wrote the ʿayn as
  a backtick ("Fu\`ad", "\`Abbas"), and two of them in one text printed the
  words between in a code font, with any markup inside as characters. A tag
  between two backticks is now escaped like any other.

## 2.9.0 (2026-10-25)

### Changed

- The artist line reads the translation's own `artist` only, in the page's
  language (`recordArtist`); the record-level `artist_names` fallback is gone
  (#129).

## 2.8.0 (2026-10-21)

Part of the legacy-parity story museumwithnofrontiers/inventory-app#2233. Rule
of 2026-10-21: the import keeps all data, and a site displays a value only
where legacy displayed it, never more. Legacy showed a picture's caption and
credits, a dynasty's name, a glossary term and a related record's
justification in the page's language only, and nothing where that language had
none. The sheets now do the same. Legacy's own fallbacks stay: a record with
no row in the page's language reads in English, and a related record's name
falls back to the main language.

### Added

- `pictureCredits(picture, language)`: a picture's photographer and copyright
  in `language`, from the per-language `photographers` / `copyrights` maps the
  packages carry from museumwithnofrontiers/inventory-app#2294 on; a package
  exported before them reads its flat fields, as before.

### Changed

- `glossaryTermsFor`, `glossaryTermsForText` and `searchGlossary` offer only
  the terms that have a row in the language asked, never one through English.
- `relatedRecords`: the justification in the language asked only.

### Changed (`/dxa`)

- The gallery and exhibition item sheets: captions and picture credits in the
  sheet's language only; linked dynasty names (field and popout) in it only;
  no credits read from another language (`attribution` dropped); a related
  record's name in the sheet's language when it has one.
- The exhibition partner pictures: captions and credits in the page's language
  only.

## 2.7.0 (2026-10-20)

Part of the legacy-parity story museumwithnofrontiers/inventory-app#2233
(C22). A Sharing History record has no artist entity, and legacy wrote its
artist per language ("Unknown", "Inconnu"); from
museumwithnofrontiers/inventory-app#2240 on, the gallery and exhibition
packages carry it on each translation as `artist`. A package without it reads
as before.

### Added

- `recordArtist(record, text)`: the artist a sheet names, the translation's
  own `artist` when it has one, else the record's `artist_names`.

### Changed (`/dxa`)

- The gallery and exhibition item sheets, and the exhibition theme pictures,
  name the artist through `recordArtist`.
- The artist field search also matches the translation's `artist`.
## 2.6.0 (2026-10-19)

Part of the legacy-parity story museumwithnofrontiers/inventory-app#2233 (C1,
C10, decision D5). Shows two fields the data packages carry from
museumwithnofrontiers/inventory-app#2232 and #2234 on; a package built before
them carries neither, and every sheet reads as it did.

### Added

- `artistLine(artist, text, { style })`: the artist line with the artist's
  life data (`artist_birthdate`, `artist_birthplace`, `artist_deathdate`,
  `artist_deathplace`), in legacy's two shapes — `'bracketed'` (Baroque Art
  and Sharing History, `Name (1660, Chemnitz-1736, Augsburg)`) and `'line'`
  (the galleries and exhibitions, on a line under the artist).
- `removeEndingPoint(text)`: legacy's own trim of the periods ending a sheet
  value.

### Changed (`/dxa`)

- The gallery and exhibition item sheets print the artist's life data under
  the artist, as legacy's `DatabaseItem.vue` did.
- Their Period / Dynasty row prints legacy's free-text line (`dynasty`); the
  record's linked dynasties stand in when it has none, and keep their popouts.

## 2.5.2 (2026-09-30)

Fixes museumwithnofrontiers/viewer-core#123, found in M11
(museumwithnofrontiers/inventory-app milestone 19).

### Fixed

- A navigation that changes both the page and `?lang=` lands on the page it
  names. The language watcher rewrote the URL of the page being left while the
  navigation was under way, which cancelled it: the visitor stayed there, in
  the new language. A language switched to while a page loads is now written
  into that page's URL once it lands.

## 2.5.1 (2026-09-26)

Part of M10 epic 8 (museumwithnofrontiers/inventory-app#2019), story
museumwithnofrontiers/inventory-app#2062.

### Fixed (`/dxa`)

- The item page's Explore-partner notice reads the shared
  `partner.item.explorePartnerNote` in place of `gallery.item.explorePartnerNote`
  / `exhibition.item.explorePartnerNote`, which said the same and which 2.5.0
  left behind. Every text reads as it did.
## 2.5.0 (2026-09-26)

Part of M10 epic 8 (museumwithnofrontiers/inventory-app#2019), story
museumwithnofrontiers/inventory-app#2062. Requires `@museumwnf/viewer-i18n`
4.5.0 (the shared entries it names).

### Changed (`/dxa`)

- The family specs read the shared entries in place of the
  `gallery.*`/`exhibition.*` twins that said the same: the item page's related
  block (`record.related.title`, `.description`, `.linkPending`), its database
  links (`catalogue.search.relatedDatabase`, `.overallDatabase`,
  `core.nav.overallDatabase`, `core.nav.artisticIntroduction`), the section
  titles (`core.section.collection`, `.timeline`) and every "See Database
  Entry" action (`catalogue.results.seeDatabaseEntry`). Every text reads as
  it did.

## 2.4.0 (2026-09-25)

Part of M10 epic 6 (museumwithnofrontiers/inventory-app#2017), story
museumwithnofrontiers/inventory-app#2056: the family layer builds on the
shared engines instead of repeating them.

### Changed (`/dxa`)

- **One legacy country-code table.** `countryIdForCode` was defined four
  times: in both families' collection and timeline composables, the
  collections' copies weaker than the timelines' (no id pass-through, no
  timeline codes). It is `useLegacyCountryCodes` now, built once by
  `useGalleryData`/`useExhibitionData`, which return `countryIdForCode` and
  `countryLabel`; the collection and the timeline composables read those and
  still return them.
- **`useExhibitionTimeline` builds on `useTimelineEvents`,** as
  `useGalleryTimeline` already did, instead of rebuilding its event pool,
  country list and search. It returns `timelineEvents`, the engine its flags
  put in force (the worldwide merge, or its own `thg_local` chronology), and
  the item page's "Timeline for this item" popout reads it the way the
  gallery's does. Visible on an exhibition's item page: the popout's events
  follow legacy's overlap rule (`class.hcr.inc.php`) instead of the start
  year alone, its "all countries" entry is translated
  (`timeline.form.allCountries`), and its country values, and the "search
  this period" link, carry the inventory id, which the results page reads as
  it reads a legacy code.

### Removed

- `useExhibitionTimeline`'s `timelineCountries`, `findEvents` and
  `timelineCountryName`, superseded by `timelineEvents` and `countryLabel`.
  Only the exhibitions' own `sheet.js` read them, and no exhibition carries
  it since the family pages moved into viewer-layout 2.18.0.
## 2.3.0 (2026-09-25)

Part of M10 epic 6 (museumwithnofrontiers/inventory-app#2017), stories
museumwithnofrontiers/inventory-app#2052, #2053 and #2054: the data half of the
family pages that move into viewer-layout's `/dxa`.

### Added (`/dxa`)

- `useExhibitionThemes(data)`: an exhibition's themes, which each of the six
  exhibitions carried as `themes.js`, `useThemePresentation.js` and
  `useThemePictures.js`. It holds the themes.json tree and its tour order, the
  About theme, legacy's route ids and Roman numerals, the picture selections
  and their parent records, and `useThemePictures(node)`.
- `buildThemePictures` and `romanFor`, the pure halves, exported for tests and
  for a site's own page.
- `useExhibitionItemDetail(data, timeline)` and
  `useGalleryItemDetail(data, timeline)`: each family's item-page spec for
  `RecordSheetView`, which each site carried in its own `sheet.js` /
  `gallery.js`. The site's `projectColors` and `noticeProjects` are read
  through `useSiteConfig()`, lazily, in both families. An exhibition record
  with no project gets the `mwnf-chip--Explore` chip. The exhibition's "search
  this period" link carries only the timeline controls' own keys, so a local
  timeline receives no country it would ignore (#2022).
## 2.2.0 (2026-09-25)

Part of M10 epic 5 (museumwithnofrontiers/inventory-app#2016), stories
museumwithnofrontiers/inventory-app#2037 and #2040.

### Added

- **The catalogue data layer** (root, `src/catalogue/catalogue.js`), for a
  catalogue site on the generic entries: the standalone products, and the
  products scaffolded from `website-template`.
  - `useCatalogue(options)`: `useCatalogueData`'s return, plus
    - the catalogue entities and lookups;
    - the item/country/partner/dynasty labels;
    - the `item`/`partner` routes;
    - `itemRow(item, meta)`, the one result row.
  - `CATALOGUE_PAGE_SIZE` (20) and `CATALOGUE_DATE_MODE` (`'overlap'`),
    named apart from `/dxa`'s `PAGE_SIZE`/`DATE_MODE`.
  - `objectsAndMonumentsSummary`, the "[N objects, M monuments]" count.
- **The field search** of legacy's `database.php` form
  (`src/catalogue/fieldSearch.js`), which the three products each typed:
  - `searchFields` (the haystacks), `searchFieldOptions` /
    `useSearchFieldOptions` / `searchFieldLabel` (the field select);
  - `searchRows` / `searchRowKeys` (the keyword rows the query carries);
  - `searchedFor` / `searchSummary` (the "searched for" line and the
    results summary);
  - `useFieldSearch`, one long-lived index whose `narrow` is a results
    spec's own.
- `useFeaturedRecord(entity, { filter })`: a site's own visible rule, applied
  before the pick. `useFeaturedRecord` reads the raw entity.

### Changed

- `partnerView()` reads `contact_persons` only. The `contact_person_1`/`_2`
  fallback is gone: every published data package ships the list
  (museumwithnofrontiers/inventory-app#2007, #2036).
## 2.1.0 (2026-09-25)

Part of M10 epic 4 (museumwithnofrontiers/inventory-app#2015), story
museumwithnofrontiers/inventory-app#2031.

### Added

- `partnerView(partner, text, ctx)` (root, `src/record/partners.js`): the
  view-model of one partner, which `@museumwnf/viewer-layout`'s upcoming
  `PartnerPanel` renders in every family. What it settles once, for every site:
  - contact persons come from `contact_persons`, in legacy order, keeping those
    with a name or a title (a package built before that list falls back to
    `contact_person_1`/`_2`; the fallback goes with those keys,
    inventory-app#2007);
  - the partner's own fax is part of the contact block;
  - a picture's caption is its `alt_text` (the DXA pages read a `captions`
    map the package never carries);
  - a website with no scheme gets `https://` (decided 2026-09-25); a scheme
    other than `http(s)` never reaches a link;
  - a hidden partner keeps its name and loses both links.

### Changed

- `useGallerySheet` / `useExhibitionSheet`: the `museum` row stays when the
  item has holder text but its partner is not in the package — its value is
  then the holder text. `@museumwnf/viewer-layout`'s `RecordSheetView` up to
  2.15 renders that text as it is; from the next minor it shows the holder
  text and the partner's summary (decision D3).
# Changelog

## 2.0.0 (2026-09-21)

Cleanup wave of epic museumwithnofrontiers/inventory-app#1727 ("Project
references move off legacy keys onto the data package's UUIDs"). Every
site had already moved to `manifest.projects` in phase 4 (1.16.0/2.14.0,
2026-09-20); this removes the legacy-key convention itself.

### Removed

- `PROJECT_ENTRIES`, `PROJECT_FAMILIES`, `projectName`, `useProjectName`,
  `projectFamily` — the legacy-key-keyed project name/colour-family
  conventions `conventions.js` carried for every site. No longer exported
  from `src/index.js`.

### Migration

- A project's name by legacy key (`projectName(key, t)` /
  `useProjectName()` / `PROJECT_ENTRIES`) → `useProjects().label(projectId)`
  or `projectLabel(manifest, projectId, lang)`, keyed by the project's UUID
  (`record.project_id`) instead of its legacy key.
- A project's colour family by legacy key (`projectFamily(key)` /
  `PROJECT_FAMILIES`) → a site's own `dataset.config.js` colour map keyed
  by project UUID (epic decision 1: no family/parent relation is modeled
  anywhere — this was always a frontend invention layered over independent
  DB rows, not a real hierarchy).

## 1.16.1 (2026-09-20)

### Fixed

- `dxa/exhibition/useExhibitionTimeline`: `usesLocalTimeline` and `hasTimeline`
  read `exhibition.has_timeline`/`exhibition.has_country_timeline` straight off
  the `exhibition` ref instead of `exhibition.value.*`, so both computeds were
  always `false` — the Timeline nav entry and the item sheet's "timeline for
  this item" popout never rendered on the-use-of-colours-in-art and
  water-in-islam, whatever the package said
  (museumwithnofrontiers/inventory-app#1826). Faithful promotion of a
  pre-existing site defect from before #1730, not a regression of the
  extraction.

## 1.16.0

Package side of epic museumwithnofrontiers/inventory-app#1730 ("Gallery/exhibition
composables move to viewer-core"), 2026-09-19. Also carries the package side
of epic museumwithnofrontiers/inventory-app#1731 ("Identical thin views fold
into the shared layer"), same day.

### Added

- `@museumwnf/viewer-core/dxa`: the gallery/exhibition-pair composables the
  four live DXA sites each carried as byte-identical local copies —
  `useGalleryData`/`useExhibitionData`, `useGalleryCollection`/
  `useExhibitionCollection`, `useGalleryTimeline`/`useExhibitionTimeline`,
  `useGalleryPartner`/`useExhibitionPartner`, `useGallerySheet`/
  `useExhibitionSheet` — promoted per family (a gallery shape for carpets/
  amulets, an exhibition shape for the-use-of-colours-in-art/water-in-islam),
  never as one composable that papers over the two real behavioural
  differences between them. `PAGE_SIZE`, `DATE_MODE`, `FACET_CATEGORIES`,
  `FACET_LABEL_KEYS` and `useFacetLabels()` are shared verbatim by both
  families. See the README's `@museumwnf/viewer-core/dxa` section for the
  full export table and the `data` object each family's composables thread
  through the rest.
- `createStandardViewer(config, siteClass, options)`: every website's
  `main.js` did the same message-merge/createViewer/mount scaffold, byte-
  identical across all seven sites but for one import specifier
  (`@museumwnf/viewer-i18n/{standalone|gallery|exhibition}`). This helper
  does the merge (`options.dictionary` + `options.ownMessages`, local wins),
  wires `siteClass` in as `config.shell` when the config doesn't already set
  one, and mounts the result. It does not import `@museumwnf/viewer-i18n`
  itself — that would force every site to carry all three family
  dictionaries, or replace a bundler-time choice with one that cannot be
  tree-shaken — so the website still imports its own family's `catalogues`
  and passes it in, along with its own CSS imports and locale glob, which
  stay in `main.js` for the same static-specifier reason. See the README's
  `createStandardViewer` section.

## 1.15.1

Part of metanull/inventory-app#1722.

### Changed

- `defineViewerConfig`'s `optimizeDeps.exclude` and `test.server.deps.inline`
  drop the transitional pre-#1722 `@metanull/*` spellings for `viewer-core`/
  `viewer-layout`, added in 1.14.0. Now that all seven websites import
  `@museumwnf/viewer-core`, `@museumwnf/viewer-layout`, `@museumwnf/viewer-i18n`
  and their own `@museumwnf/<site>-data` package, the `@metanull/*` entries
  no longer match any consumer's import specifier and only mask a site
  regressing back to the old name instead of catching it.

### Fixed

- A stale comment in `ci.yml` still described the downstream data packages
  as `@metanull/*-data`; corrected to `@museumwnf/*-data`.

## 1.15.0

Phase 3 of epic metanull/inventory-app#1727 ("Project knowledge moves into
the data package").

### Added

- `projectLabel(manifest, projectId, lang)` / `projectLinks(manifest, projectId)`
  / `useProjects()` read the new `manifest.projects` section every exporter
  emits since #1727 phase 2 — a project UUID → name/site/related-database/
  artistic-introduction map. Additive: a data package built before phase 2
  simply has no `projects` key, and every function answers `null` for that
  exactly as it does for an unknown project id, never throwing.

### Deprecated

- `PROJECT_ENTRIES`, `PROJECT_FAMILIES` and `projectFamily()` — project data
  belongs in the data package, not in a table viewer-core carries for every
  website. Kept for sites that have not migrated (phase 4); removed in the
  cleanup wave. `projectName()`/`useProjectName()` are unaffected — they
  still resolve a legacy key through the installed texts.

## 1.14.0

Part of the M1 npmjs-publishing epic (metanull/inventory-app#1721).

### Changed

- Package renamed `@metanull/viewer-core` → `@museumwnf/viewer-core` and
  publishing moves to npmjs (`registry.npmjs.org`) via trusted publishing
  (OIDC), replacing GitHub Packages for all future versions. The last
  `@metanull/viewer-core` version stays published, frozen, on GitHub
  Packages. `publishConfig.registry` now points at npmjs; `release.yml`
  passes `registry: npmjs` to `package-release.yml@v1.6.0`.
- `ci.yml`'s `package-ci.yml` pin moves to `v1.6.1`, which alias-installs a
  renaming PR's tarball under both the new and the pre-rename name in the
  downstream site matrix — without it, every site (still importing
  `@metanull/viewer-core`) would silently build against the last published
  version instead of this PR's code (metanull/viewer-workflows#17).
- `defineViewerConfig`'s `optimizeDeps.exclude` and `test.server.deps.inline`
  now list both the `@museumwnf/*` and the transitional `@metanull/*` names
  for `viewer-core`/`viewer-layout`. Those arrays are matched against the
  *site's own* import specifier, which still says `@metanull/*` until every
  site completes metanull/inventory-app#1722; matching only the new name
  silently stopped inlining/excluding this package for every current
  consumer, so Vitest externalized it and Node's loader choked on the raw
  `.vue` sources with `Unknown file extension ".vue"`.

## 1.13.2

### Fixed

- `defineViewerConfig` resolves the `@inventory-data` alias against the project
  root, not its own installed path (#92). The helper now accepts an optional
  `root` parameter (default `process.cwd()`) to resolve the data package from
  the correct location.

## 1.13.1

### Added

- `defineViewerConfig` on its own `./vite` entry point (#88): separates the Vite config
  helper from the testing barrel, which reaches a `.vue` file that Node.js cannot parse.
  A `vite.config.js` now imports from `@metanull/viewer-core/vite` instead of
  `@metanull/viewer-core/testing`, and the testing barrel re-exports it for backward
  compatibility. The entry includes a comment explaining why it is separate.

## 1.13.0

Wave K of the shared-pages epic (metanull/inventory-app#1692, #1702).

### Added

- `useSiteRights()` and `sourceUrl(route)` (#79): the rights holder, terms
  address and attribution a citation needs, from the data package's
  `manifest.rights` (inventory-app#1690), and the address of a page on its
  actual deployment, from a new `site.origin` config key — neither the
  package nor the router alone can know where a site is served, so both
  facts are declared once and read from here rather than assembled by every
  composed view. `termsUrl` falls back to `mwnfLinks.legalNotice` for a
  package built before the block existed; `sourceUrl` returns null for a
  website that declares no `site.origin`, so a page renders its citation
  without a source address rather than one that resolves nowhere once
  copied out of the app. `citation()`'s signature is unchanged; the sheet
  engine feeds it a `permalink` from `sourceUrl` next.

## 1.12.3

### Fixed

- `eventDateLabel` (#84): when `date_from_description` and `date_to_description` are equal after trimming, return the single value instead of the pair — legacy printed the pair only when they differ, and the era branch collapses an equal year pair the same way.

## 1.12.2

### Fixed

- `eventDateLabel` (#82): the label under a timeline event now prefers the date description over
  the title — a title is not a date, and every package's named event carries a date description
  too, so the name is tried only as a fallback for an event with no date description at all.

## 1.12.1

### Fixed

- `useCollectionTree` (#80): `entity` and `source` in the composable's return are now plain
  strings (not computed refs). Both values are fixed by the options at call time and never
  change; consumers read them as strings for entity lookups, so a ref object breaks every
  translation read.

## 1.12.0

### Fixed

- `collectionTree.js` (#64): the tree built by `useCollectionTree`, `buildCollectionTree`,
  and `collectionTreeFromThemes` now carries its `entity` and `source` so a consumer
  handed a built tree (e.g. viewer-layout's `EssayView`) can read the nodes' texts
  without being told the entity a second time. Fixes islamicart's theme pages showing
  internal names instead of theme titles.

## 1.11.0

The testing kit of wave G (metanull/inventory-app#1695), released separately because it merged after 1.10.0 was cut.

### Added

- `mountSite(config, messages, hash)` (#62): shared smoke-test helper to mount
  a website on a detached DOM node, set the window hash, and return the app, host,
  and ready router. Seven smoke tests mount the website; this exports the one
  pattern they replicate.
- `checkRoutes(config, { names, legacyPaths })` (#62): verify every route has
  a name, no route is a catch-all, and expected names and legacy paths are
  present. Returns the problems found (empty if all is well).
- `checkSectionMeta(config)` (#62): verify every route has a `meta.section`
  string, used by the menu to highlight the current page.
- `checkTextsRendered(host, { namespaces })` (#62): match text keys in a
  rendered host against a regex; returns the namespaces found.
- `defineViewerConfig({ dataPackage, inline, plugins })` (#62): return the
  Vite config object the seven websites duplicate — the `@inventory-data` alias,
  `optimizeDeps` to inline the viewer packages, 60s test timeout, and test
  environment set to jsdom. `dataPackage` is the npm package name;
  `inline` is an optional array of extra packages to inline in tests;
  `plugins` is the Vite plugins array.

## 1.10.0

Wave G of the shared-pages epic (metanull/inventory-app#1695).

### Added

- `useCatalogueData({ eager, defaultLanguage, visible, glossary })` (#58):
  the wrapper half of seven sites' data composables (2,376 lines) — a
  three-line `tr`, a memoised `loadEnglish`, a one-shape label helper
  (`mdStrip(tr(entity, id).name ?? record.internal_name ?? id)`), and the
  `md`/`mdInline`/`mdStrip`/`availableLanguages`/`loadTranslations`/
  `translations` re-exports, rewritten by each site around whichever
  entities and visibility rules were its own. `visible[name]` turns a
  per-build language filter, a hidden-partner rule or a `display_status`
  check from code repeated on every page that lists that entity into one
  declaration; `entity(name)`/`index(name)` are `entityRef`/`byId` narrowed
  by it. `md`/`mdInline` bind the site's own glossary by default, so a page
  calls `md(text)` and its terms are marked, without losing the ability to
  pass a record's own terms instead. What survives in a site's own
  composable is what genuinely differs — routes, legacy key mappings,
  chrome images, sibling lists.
- `md`, `mdInline`, `mdStrip` and `glossaryTermsForText` (#57): the seven
  sites each wrapped `renderBlock`/`renderInline`/`renderPlain` in a local
  `md`/`mdInline`/`mdStrip`, under two incompatible signatures
  (`md(text, glossary)` on the standalone sites, `md(text, { glossary })`
  on the DXA sites) — `md(text, { glossary, breaks = true })`, `mdInline`
  and `mdStrip` are that wrapper, written once, under the one signature.
  `glossaryTermsForText(text, language, { entity })` is `glossaryTermsFor`'s
  counterpart for a text that has no `glossary_ids` column to read — a
  dynasty history, a theme essay — replacing the two places that scanned
  the whole glossary against free text by hand
  (islamicart's `DynastyDetail.vue`, water-in-islam's `useGlossary.js`),
  one of which matched a spelling as a plain substring rather than a whole
  word. Matching is cached per glossary list the same way the render
  pipelines are, so scanning a text costs one pass over the glossary, not a
  rebuilt regex.
- `useCollectionTree`'s `childType` now also accepts an array (indexed by
  depth below the root) or a function `(node, depth, parent) => boolean`
  (#54, #66, follow-up). A single type applied at every depth was fine for
  sharing history's exhibitions → themes filter (dropping the National
  Context siblings), but its tree has a second level of the same shape one
  layer down — themes → chapters — and a single type dropped the chapters
  along with it. `buildCollectionTree`/`collectionTreeFromThemes` and
  `useCollectionTree` all read the richer form through the same `children()`
  every other method is built on, so `walk()`, `itemsUnder()`, `containing()`
  and the rest follow it for free.
- `useCollectionTree` (#54): a collection tree rooted at a purpose marker
  (`purpose` or an explicit `rootId`), over a flat `collections.json`-shaped
  array — `root`, `byId`, `children(id)`, `parents(id)`, `breadcrumb(id)`,
  `itemsUnder(id)`, `containing(itemId)`, `walk()` (the flattened
  depth-first sequence) and `previous(id)`/`next(id)` over it, crossing a
  theme boundary for free because `walk()` is what they read by index.
  Replaces three standalone composables that each walked `collections.json`
  by `parent_id` and `display_order` and each wrote the same reverse
  "collections containing this item" scan by hand (islamicart, baroqueart,
  sharinghistory). `collectionTreeFromThemes` adapts the DXA sites'
  pre-built `themes.json` (`sub_themes[]`, `pictures[]`) to the same
  interface, so a fourth shape gets it without a second implementation.
  `buildCollectionTree`/`collectionTreeFromThemes` are pure; `useCollectionTree`
  is the reactive form over `entityRef`.
- `centuryPresets()` (#60): the century boundaries three Database forms build
  locally (Islamic Art, Baroque Art), reproducing legacy `database.php:88–124`;
  returns `{ from: [501, 601, …, 2001], to: [600, 700, …, 2000] }` — the
  asymmetry between the two lists is preserved. The default range (501–2000) is
  the same as the legacy form's initial state.
- `useSearchLanguage(entity)` (#60): the search-language rule common to three
  DatabaseResults pages — a sorted list of languages the entity's translations
  exist in, and a ref for the user's selection, with a watcher that loads the
  translations when the selection changes. Three websites read it from locally.
- `useTimelineEvents` (#55): the engine of a Timeline results page, one
  implementation for the three axes legacy split across separate
  endpoints — the worldwide country merge, an exhibition's own narrative
  chronology in its place, and Sharing History's further split by which
  exhibition an event belongs to. The event overlap rule was triplicated
  verbatim across Islamic Art, Baroque Art and Sharing History, mirroring
  legacy `class.hcr.inc.php`, and existed again as `findEvents` in
  carpets' `useTimeline.js`, the best-factored copy; carpets and
  water-in-islam separately wrote the DXA sites' local-chronology handling.
  `overlapsRange`, `effectiveYearTo` and `eventDateLabel` are exported on
  their own, pure. The DXA legacy 2-letter country code table stays out of
  this package — a site that keys its Timeline URLs on it passes its own
  `countryIdForCode`.
- `useKeywordIndex`'s fields grammar gains `rank: 'hits'` and `expand` (#61,
  Decision D3), off by default. `rank: 'hits'` orders matches by how many of
  the query's rows each one matched, then chronologically, undated last —
  legacy `database_results.php`'s `ORDER BY nn DESC, pkdate ASC`, which the
  ports had dropped in favour of no order at all. `expand(keyword, language)`
  searches alternative spellings of a keyword alongside it; `glossaryExpansion`
  and `countryExpansion` are the two legacy rules — a glossary term matches by
  any of its spellings in the search language, and a term naming a country
  matches that country's records too — and `combineExpansions` runs both
  through the single hook the composable takes. The DXA boolean grammar is
  untouched.
- `groupByCountry` and `partnerHierarchy` (#56): the country grouping seven
  partner lists wrote seven ways — main/associated tiers on a named field,
  an A–Z/Z–A order — as one derivation, and the `parent_id` relationship
  legacy nested associated partners under their parent by, carried on a
  third of the standalone partners and read by no site until now. Fixed in
  #69: a record with `level: null` (every partner without curated hierarchy,
  all partners on DXA sites) is now main, not associated.
- `projectFamily`/`PROJECT_FAMILIES` (#59), beside `projectName`: the two
  exhibition sites re-hard-coded this table as English literals because
  nothing shared carried it, which is why a project name translates on the
  galleries and not on the exhibitions.
- `@metanull/viewer-core/legacy` (#59): `partnerKey`, `partnerFromKey` and
  `itemFromUidPath`, the `backward_compatibility`-decoding mappings the
  four DXA sites each wrote near-identically, including Sharing History's
  variant where a partner's legacy key carries the country as its own
  prefix rather than a fourth colon-separated segment. Pure, over plain
  lists — a separate entry point because only a site built against these
  legacy shapes needs it.
- `sectionMeta(chrome)` and `mwnfLinks` (#59): the four-line `meta()`
  helper and the twelve portal addresses every DXA `dataset.config.js`
  copied.

## 1.9.1

### Fixed

- A deep link opened the home page. On a multilingual website the language
  watcher rewrote the URL with `?lang=` from the router's start location,
  `/`, before the navigation the visitor arrived with had resolved, and that
  replace cancelled it: `#/timeline` landed on `#/?lang=en`, on every
  website, from every bookmark and every shared link. The watcher now leaves
  the router alone until the first navigation is through — the guard already
  puts the language in that navigation's URL. Found by the template's test of
  the composed pages, which mounts a website on the page under test.

## 1.9.0

Wave E of the shared-pages epic (metanull/inventory-app#1691), this
package's part (#50). Additive.

### Added

- `config.views = { home, list, detail }`: the components that render the
  three slots every website has — `/`, and the `<entity>-list` /
  `<entity>-detail` routes `features.entities` publishes — in place of the
  generic `HomeView`, `ListView` and `DetailView`, which stay the defaults
  and the tools for looking at a new dataset. The composed views a website
  names there are `@metanull/viewer-layout/views`: they are made of that
  package's components on this package's composables, and this package does
  not depend on the layout, which is why they are not here. `resolveViews`
  answers what a configuration resolves to.

## 1.8.0

Wave B of the shared-pages epic (metanull/inventory-app#1691): the engine of
the list pages and the record page, written once. Additive — nothing a
website has changes; the composables exist for the websites to move onto.

### Added

- **List pages** (#42–#46). `useListQuery` — filters and page bound to the
  route query, encoding the routing convention once (eleven views wrote it by
  hand). `paginate` / `usePagination` / `sortChronological` — the DXA page
  shape, which `ListView` now uses too. `facetOptions` / `useFacets` — option
  lists from whatever records the caller hands over, so the standalone rule
  (all records) and the DXA rule (the matching subset) stay the caller's
  choice. `inDateRange` / `dateRange` with the two legacy date rules named,
  `overlap` and `contain`, and a test that pins where they disagree;
  `yearBuckets` / `yearBucketsFromRange` carried verbatim from four copies,
  reading `catalogue.era.*`; `eraLabel`, `roundOutward`. `useKeywordIndex`
  — the field grammar of `database.php` and the boolean full-text grammar of
  the DXA sites under one interface, with the haystack cache invalidated when
  a language's translations change.
- **Record pages** (#48, #49). `useRecordSheet` — on top of
  `useRecordLanguage`: the loads every sheet performs (the record's entity and
  the related entities it names, in the active language *and* in English, so
  the fallback is loaded rather than assumed), `text`, `ready`, the glossary
  terms and the spelling list for the renderers, and an attribution fallback
  across languages for credits the importer filed on one row only.
  `sheetRows` — the field engine: a spec of `{ key, label, value, render,
  when }` in, rendered rows without empties out; the spec stays the site's.
  `useGlossaryPopup`, `searchGlossary`, `citation`, `relatedRecords` /
  `useRelatedRecords`, `timelineLinkFor`.
- **Conventions** (#47). `projectName` / `useProjectName` / `PROJECT_ENTRIES`
  over `core.project.*`; `meta.section` on a route and `useSection()` to read
  it; `useFeaturedRecord` for a landing page's spotlight.
- Fixture: an `objects` entity with dates, a country, tags, images, glossary
  ids and related items, and a `glossary` entity with spellings in two
  languages, so the engine is tested against records shaped like a site's.

## 1.7.1

### Fixed

- `checkOfferedLanguages(config, { declared })` accepts the same narrowing
  `offeredLanguages({ declared })` does. The two helpers were meant to apply
  one rule, but the check only knew the package's declaration, so a website
  that narrows it — Sharing History offers English where its package declares
  English and French — failed its own language test the moment its package
  started declaring site languages. Found by the first data packages that
  carry `manifest.site` (inventory-app#1685).
- `offeredLanguages({ declared })` narrows the package's declaration and no
  longer widens it: a code the website lists that the package does not declare
  for the site is dropped, as the documentation already said it was.

## 1.7.0

### Removed

- The `vue-i18n` bridge and the `vue-i18n` peer dependency (#38). Since 1.2.0
  nothing in this package read its texts through vue-i18n; the library stayed
  installed only because `@metanull/viewer-layout` 1.x and a handful of website
  views still called its `useI18n()`. Those are all migrated now, so the bridge
  module, the `app.use()` call and the locale watch that kept the two in step
  are gone.

  **Breaking for anything that still calls vue-i18n.** An application built
  with `createViewer` no longer installs it, so a component reading
  `useI18n()` from `vue-i18n` throws instead of falling back. Import
  `useI18n` from `@metanull/viewer-core` — the same `{ locale, t }` shape,
  minus interpolation and pluralisation, which this platform does not have.
  `$t` in a template is unaffected: it has been this package's own since 1.2.0.

  Websites keep `vue-i18n` in their own `package.json` only if their own code
  still imports it; none of the seven does.

## 1.6.0

The alignment pass (metanull/inventory-app#1683): one architecture for every
website, provided here so no site has to build its own.

- `useEntities(names)` / `loadEntities` / `byId` (#32): the standard way a
  website reads its records — one shared ref per entity, `null` until its
  chunk arrives, one cache. A route declaring `meta.entities` has them
  loaded before its view is created; the page shows `core.status.loading`
  until the first route has resolved. `import … from '@inventory-data/…'`
  in site code is forbidden.
- `useRecordLanguage(record)` (#33): the record language, independent of the
  site language — site language, then English, then the record's first;
  a transient toggle that never touches the URL or the site language; `dir`.
- `renderPlain(text)` (#34), next to `renderBlock`/`renderInline`, and the
  Markdown tests the seven websites carried, moved here. `marked` stops
  being a site dependency. The three renderers are also exported from
  `@metanull/viewer-core/i18n`.
- The routing convention (#35): a default `scrollBehavior`, redirect-only
  `config.legacyRoutes`, `NotFoundView` on a `/:pathMatch(.*)*` catch-all
  (`config.notFound` to replace it or leave it out). `NotFoundView` reads
  `core.notFound.page`, published in viewer-i18n 1.6.0.
- `offeredLanguages()` and `languageLabels()` (#36): the one rule deciding
  what a website offers, read from `manifest.site.languages`; the shared
  check `checkOfferedLanguages` on the new `@metanull/viewer-core/testing`
  entry point.
- `config.media` and `config.links` (#37), `useSiteConfig()` and
  `mediaUrl(path, size)`: no site reads `import.meta.env` or carries an
  address outside `dataset.config.js`.

## 1.5.0

- `renderBlock`/`renderInline` gain an optional `glossary` — `[{ id, spelling }]`
  — that highlights every occurrence of a spelling as
  `<span class="gloss-term" data-gid="…">`, as a marked inline extension: a
  token the parser produces, not HTML smuggled through the source. Escaping
  of raw HTML is unaffected — it is a second `Marked` instance built per
  distinct glossary (cached), not a relaxation of the existing one.
- Fixes [#30](https://github.com/metanull/viewer-core/issues/30): three
  websites built their own glossary highlighting by wrapping spellings in
  that same span *before* handing the text to this package, which escaped it
  like any other raw HTML the moment 1.3.0 started escaping raw HTML on
  sight. The span was never in the record — the sites' own `glossify()` is
  now redundant and gets deleted there.

## 1.4.0

- `useDataPackage()` gains `availableLanguages(entity)`, `loadTranslations(entity, lang)`,
  `translations(entity, lang)` and `tr(entity, id, lang, fallbackLang)` — a shared,
  glob-based way to lazy-load `translations/<entity>.<lang>.json` by name.
- Four websites (carpets, amulets, water-in-islam, the-use-of-colours-in-art) had
  already hand-rolled this same logic independently, near-identically, because
  nothing shared provided it. Three others (islamicart, baroqueart,
  sharinghistory) instead resolved one language — items — with
  `` import(`.../items.${lang}.json`) ``: a dynamic import with an interpolated
  specifier, which a bundler cannot resolve statically, so it bundles every
  language of that entity eagerly instead of lazily loading the one requested.
  For islamicart, whose `translations/` totals ~28 MB across 62 files, this
  made the production build unable to finish in CI. All seven websites now
  read translations the one way this exports.

## 1.3.0

- `renderBlock` and `renderInline` take `{ breaks: true }`, for text that comes
  from a record rather than from the dictionary. A field arrives from a database
  where a newline was typed to be a line break; a translated text is prose and
  wraps freely. Same escaping either way.
- `DetailView` renders record fields through that pipeline instead of calling
  `marked.parse` with HTML enabled. The importer converts legacy HTML to
  Markdown on the way in, so a tag reaching a field is a fault upstream: it now
  shows as the characters it is, rather than being rendered and hidden.
- This is the only Markdown pipeline in `viewer-core` again, and it is exported
  so a website does not need a second one.

## 1.2.1

- The texts are keyed on `Symbol.for('@metanull/viewer-core:i18n')` rather than
  a module-local `Symbol`. With two entry points onto the same module, a
  bundler can load it twice — `createViewer` reaching it relatively and
  `viewer-layout` through `/i18n` — and two copies meant two distinct keys: the
  application provided one, the layout injected the other, and `useI18n()`
  threw "no texts installed" in an application that plainly had them. Seen on
  every website's smoke test as soon as `viewer-layout` 2.0.0 was installed
  against one.

## 1.2.0

- New entry point `@metanull/viewer-core/i18n`, exporting the text runtime on
  its own. The package root re-exports `useDataPackage`, whose
  `import.meta.glob` of the data package needs an `@inventory-data` alias, so a
  package that wants only `useI18n` had to define that alias or fail to build.
  `@metanull/viewer-layout` 2.0.0 is the one that needs this; both specifiers
  resolve to the same module, so an application still has one set of texts.

## 1.1.0

- Texts are handled here, by a first-party module of about thirty lines, with
  no i18n library: `useI18n()` → `{ t, locale }`, `$t` in templates,
  `mergeMessages()` for the one merge rule (local wins), and `<I18nText>` /
  `<I18nTextInline>` rendering Markdown through `marked` — one pipeline for
  the whole platform, escaping raw HTML rather than passing it through.
- A language service: the language is resolved once from `?lang=`, then the
  visitor's remembered choice, then their browser, then English, skipping
  anything the website does not offer. On a multilingual website the URL
  carries `?lang=`, and `lang` / `dir` are set on `<html>` — so a
  right-to-left language now renders right to left, which it never did.
- The built-in `chrome.*` English strings are gone. Shared texts live in
  `@metanull/viewer-i18n`; this package's own views use `core.*` entries from
  the catalogue the website passes. `chrome.page` ("Page {page} of {total}")
  has no replacement: the position is rendered next to the labels instead of
  inside a text, because a text carrying a number cannot be translated without
  carrying the number's place in the sentence too.
- `vue-i18n` is still installed and nothing here uses it. It stays until
  `@metanull/viewer-layout` 2.0.0 and the websites' own views are migrated —
  see `src/i18n/vue-i18n-bridge.js`.

## 0.2.1

- `useDataPackage` no longer surfaces the data package's own `package.json`
  as an entity (any installed npm package has one; the glob now excludes it).

## 0.2.0

- New optional `config.shell`: a page-shell component (e.g. `PageShell` from
  `@metanull/viewer-layout`) rendered around the active view. It receives
  `languages`, everything in `config.navigation`, and the reactive `language`;
  its `update:language` event sets the global vue-i18n locale.

## 0.1.0

- Initial release: createViewer, useDataPackage, hash router with feature-flagged routes, vue-i18n harness with default English chrome strings, HomeView / ListView / DetailView, structural base.css.

