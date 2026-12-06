import { computed, ref } from 'vue'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { isSiteTimeline, loadEntities } from '../../src/index.js'
import { entityRef } from '../../src/composables/useEntities.js'
import { useLegacyCountryCodes } from '../../src/dxa/countryCodes.js'
import { useExhibitionCollection } from '../../src/dxa/exhibition/useExhibitionCollection.js'
import { useExhibitionTimeline } from '../../src/dxa/exhibition/useExhibitionTimeline.js'
import { useExhibitionPartner } from '../../src/dxa/exhibition/useExhibitionPartner.js'
import { useExhibitionSheet } from '../../src/dxa/exhibition/useExhibitionSheet.js'
import { useExhibitionItemDetail } from '../../src/dxa/exhibition/useExhibitionItemDetail.js'
import { setSiteConfig } from '../../src/siteConfig.js'
import { sheetRows } from '../../src/record/recordSheet.js'

// The exhibition family's spec composables, over a small hand-built `data`
// object shaped like the return value of `useExhibitionData()` — no data
// package required, so these tests read as plainly as the specs themselves.

const countries = ref([
  { id: 'c-eg', code: 'eg', iso_code: 'EG', internal_name: 'Egypt' },
  { id: 'c-sy', code: 'sy', iso_code: 'SY', internal_name: 'Syria' },
])
const countryById = computed(() => new Map(countries.value.map((c) => [c.id, c])))

const tags = ref([{ id: 't-bowl', category: 'type', legacy_tag_id: '42', label: 'Bowl' }])
const tagById = computed(() => new Map(tags.value.map((t) => [t.id, t])))

const partners = ref([{ id: 'p-1', internal_name: 'Museum One' }])
const partnerById = computed(() => new Map(partners.value.map((p) => [p.id, p])))

const items = ref([
  {
    id: 'item-1', internal_name: 'Bowl', country_id: 'c-eg', partner_id: 'p-1',
    tag_ids: ['t-bowl'], start_date: 900, end_date: 950, project_id: 'proj-a',
    owner_reference: 'INV-1', artist_names: [], images: [{ url: 'bowl.jpg' }], dynasty_ids: [],
  },
  {
    id: 'item-2', internal_name: 'Lamp (Explore)', country_id: 'c-sy', partner_id: 'p-1',
    tag_ids: [], start_date: null, end_date: null, project_id: null,
    owner_reference: 'INV-2', artist_names: [], images: [], dynasty_ids: [],
  },
])
const itemById = computed(() => new Map(items.value.map((i) => [i.id, i])))

const translationsByLang = {
  en: { 'item-1': { name: 'Glazed *bowl*', dates: '10th century', location: 'Cairo' }, 'item-2': { name: 'Lamp' } },
}

// The chronologies are the fixture package's (tests/fixtures/data-package):
// viewer-core's `useTimelineEvents`, which the exhibition timeline builds
// on, reads them from the entity store, as a site's data layer does. The
// worldwide merge carries Egypt (ev1, ev2, and ev4 on an exhibition-bound
// row) and Syria (ev3, the undated ev7); the `thg_local` row carries ev5 and
// ev6, both in 1400.
const timelines = entityRef('timelines')
const timelineEvents = entityRef('timeline_events')
beforeAll(() => loadEntities(['timelines', 'timeline_events']))

const manifest = { projects: { 'proj-a': { name: { en: 'The Use of Colours in Art' } } } }

function makeData(exhibitionOverrides = {}) {
  const labelOf = (entity, id) => {
    if (!id) return ''
    if (entity === 'countries') return countryById.value.get(id)?.internal_name ?? id
    if (entity === 'partners') return partnerById.value.get(id)?.internal_name ?? id
    return id
  }
  return {
    manifest,
    defaultLang: 'en',
    // A shallowRef, matching useExhibitionData()'s entityRef('exhibition') —
    // every read in useExhibitionTimeline must go through `.value`.
    exhibition: ref({ has_timeline: true, has_country_timeline: false, ...exhibitionOverrides }),
    tr: (entity, id, lang = 'en') => translationsByLang[lang]?.[id] ?? {},
    translations: () => ({}),
    mdInline: (s) => String(s).replace(/\*/g, ''),
    mdStrip: (s) => String(s).replace(/\*/g, ''),
    labelOf,
    // What useExhibitionData() adds over the lists below.
    ...useLegacyCountryCodes({ countries, countryById, timelines, labelOf }),
    itemRoute: (item) => ({ name: 'item', params: { id: item.id } }),
    projectName: (item, lang = 'en') => manifest.projects[item?.project_id]?.name?.[lang] ?? null,
    projectHomeSite: (item) => (item?.project_id === 'proj-isl' ? 'islamicart' : null),
    isHiddenPartner: (partner) => partner?.id === 'hidden-1',
    isExploreRecord: (item) => !item?.project_id,
    dynastyById: computed(() => new Map()),
    partnerRoute: (partner) => ({ name: 'partner', params: { id: partner.id } }),
    countries,
    tags,
    countryById,
    tagById,
    partnerById,
    itemById,
    timelines,
    timelineEvents,
    items,
    labelOfCountry: countryById,
  }
}

const t = (key) => key

describe('useExhibitionCollection', () => {
  const data = makeData()
  const collection = useExhibitionCollection(data)

  it('builds a tile with the project line only when the manifest names one', () => {
    const withProject = collection.tile(items.value[0], t)
    expect(withProject.meta).toContain('catalogue.results.forProject The Use of Colours in Art')

    const explore = collection.tile(items.value[1], t)
    expect(explore.meta.some((m) => m.startsWith('catalogue.results.forProject'))).toBe(false)
  })

  it('scopes the results spec to records this build can actually render', () => {
    expect(collection.collectionResults.scope(items.value[0])).toBe(true)
    expect(collection.collectionResults.scope({ id: 'not-in-package' })).toBe(false)
  })

  it('the results summary counts against the whole renderable set, not the page', () => {
    const summary = collection.collectionResults.summary({ filters: {}, pageInfo: { total: 1 }, t })
    expect(summary[1].value).toBe('catalogue.results.outOf 2 catalogue.results.objects')
  })

  it('facets a country by its ISO code when the package ships one, else its legacy code (inventory-app pass 6)', () => {
    const saved = countries.value
    try {
      countries.value = [
        { id: 'c-eg', code: 'eg', iso_code: 'EG', internal_name: 'Egypt' },
        { id: 'c-sy', code: 'sy', iso_code: 'SY', internal_name: 'Syria' },
      ]
      expect(collection.FACETS.country.values({ country_id: 'c-sy' })).toBe('sy')
      expect(collection.FACETS.country.values({ country_id: 'c-eg' })).toBe('eg')
      countries.value = [{ id: 'c-ae', code: 'ua', iso_code: 'AE', internal_name: 'UAE' }]
      expect(collection.FACETS.country.values({ country_id: 'c-ae' })).toBe('ae')
      expect(collection.FACETS.country.values({ country_id: 'none' })).toBeNull()
    } finally {
      countries.value = saved
    }
  })
})

describe('useExhibitionTimeline', () => {
  it('uses the exhibition\'s own chronology when it has a local timeline and no country flag', () => {
    const data = makeData({ has_timeline: true, has_country_timeline: false })
    const collection = useExhibitionCollection(data)
    const timeline = useExhibitionTimeline(data, collection)
    expect(timeline.usesLocalTimeline.value).toBe(true)
    expect(timeline.hasTimeline.value).toBe(true)
    expect(timeline.timelineSpec.value.scope).toBe('local')
    // No country picker on the local-chronology shape.
    expect(timeline.timelineEvents.countries.value).toEqual([])
  })

  it('uses the worldwide country chronology when has_country_timeline is set', () => {
    const data = makeData({ has_timeline: true, has_country_timeline: true })
    const collection = useExhibitionCollection(data)
    const timeline = useExhibitionTimeline(data, collection)
    expect(timeline.usesLocalTimeline.value).toBe(false)
    expect(timeline.hasTimeline.value).toBe(true)
    expect(timeline.timelineSpec.value.scope).toBe('country')
    expect(timeline.timelineEvents.countries.value.map((row) => row.value)).toEqual(['all', 'c-eg', 'c-sy'])
  })

  it('has no Timeline section at all when both chronology flags are false', () => {
    const data = makeData({ has_timeline: false, has_country_timeline: false })
    const collection = useExhibitionCollection(data)
    const timeline = useExhibitionTimeline(data, collection)
    expect(timeline.hasTimeline.value).toBe(false)
    // Still the exhibition's own chronology by scope, even though nothing
    // surfaces a link to it — the flags gate navigation, not data.
    expect(timeline.usesLocalTimeline.value).toBe(true)
  })

  it("finds a country's events on viewer-core's engine, by legacy code or id, texts attached", () => {
    const data = makeData({ has_timeline: true, has_country_timeline: true })
    const timeline = useExhibitionTimeline(data, useExhibitionCollection(data))
    expect(timeline.timelineEvents.findEvents({ country: 'eg' }).map((e) => e.id)).toEqual(['ev1', 'ev2', 'ev4'])
    expect(timeline.timelineEvents.findEvents({ country: 'c-eg' }).map((e) => e.id)).toEqual(['ev1', 'ev2', 'ev4'])
    // Legacy's overlap rule (`class.hcr.inc.php`), the one the gallery reads.
    expect(timeline.timelineEvents.findEvents({ country: 'c-eg', begin: 900, end: 1000 }).map((e) => e.id)).toEqual(['ev1'])
    expect(timeline.timelineEvents.findEvents({ country: 'c-eg' })[0].text).toEqual({})
  })

  it("reads the exhibition's own chronology alone when that is the section's", () => {
    const data = makeData({ has_timeline: true, has_country_timeline: false })
    const timeline = useExhibitionTimeline(data, useExhibitionCollection(data))
    expect(timeline.timelineEvents.findEvents({}).map((e) => e.id)).toEqual(['ev6', 'ev5'])
  })

  // A site built from the inventory's own data (inventory-app#2727) says
  // which chronology it shows in its config; the package's flags are then
  // not read.
  describe("the site's own choice, `exhibition.timeline` in its config", () => {
    const withChoice = (timeline, flags) => {
      setSiteConfig({ exhibition: { timeline } })
      const data = makeData(flags)
      return useExhibitionTimeline(data, useExhibitionCollection(data))
    }
    afterEach(() => setSiteConfig({}))

    it("'site' shows the site's own chronology, whatever the package's flags", () => {
      const timeline = withChoice('site', { has_timeline: false, has_country_timeline: true })
      expect(timeline.hasTimeline.value).toBe(true)
      expect(timeline.usesLocalTimeline.value).toBe(true)
      expect(timeline.timelineEvents.findEvents({}).map((e) => e.id)).toEqual(['ev6', 'ev5'])
    })

    it("'country' shows the worldwide merge", () => {
      const timeline = withChoice('country', { has_timeline: true, has_country_timeline: false })
      expect(timeline.hasTimeline.value).toBe(true)
      expect(timeline.usesLocalTimeline.value).toBe(false)
    })

    it('false offers no Timeline section', () => {
      const timeline = withChoice(false, { has_timeline: true, has_country_timeline: true })
      expect(timeline.hasTimeline.value).toBe(false)
    })
  })
})

describe('a package built from the inventory\'s own data (inventory-app#2727)', () => {
  it("keys a tag facet on the tag's own id, whether or not the tag has a legacy id", () => {
    const saved = tags.value
    tags.value = [...saved, { id: 't-lamp', category: 'type', label: 'Lamp' }]
    const savedItem = items.value[1]
    items.value = [items.value[0], { ...savedItem, tag_ids: ['t-lamp'] }]
    try {
      const collection = useExhibitionCollection(makeData())
      expect(collection.FACETS.type.values(items.value[0])).toEqual(['t-bowl'])
      expect(collection.FACETS.type.values(items.value[1])).toEqual(['t-lamp'])
      expect(collection.tagId('t-lamp')).toBe('t-lamp')
      expect(collection.tagLabel('t-lamp')).toBe('Lamp')
      expect(collection.tagLabelForLegacy).toBe(collection.tagLabel)
    } finally {
      tags.value = saved
      items.value = [items.value[0], savedItem]
    }
  })

  it("reads an old link's legacy country code through the site's own legacyPaths.countries", () => {
    const collection = useExhibitionCollection(makeData())
    expect(collection.FACETS.country.canonical('eg')).toBe('eg')
    expect(collection.FACETS.country.canonical('xx')).toBeNull()
    setSiteConfig({ legacyPaths: { countries: { xx: 'c-sy' } } })
    try {
      expect(collection.FACETS.country.canonical('xx')).toBe('sy')
      expect(collection.FACETS.country.canonical('eg')).toBe('eg')
      expect(collection.FACETS.country.canonical('zz')).toBeNull()
    } finally {
      setSiteConfig({})
    }
  })

  it("reads a legacy facet value in an old link only through the site's own legacyPaths.tags", () => {
    const collection = useExhibitionCollection(makeData())
    // The tag's legacy_tag_id is not read: without the site's list, '42' is nothing.
    expect(collection.tagId('42')).toBeNull()
    expect(collection.FACETS.type.canonical('42')).toBeNull()
    expect(collection.tagLabel('42')).toBe('42')
    setSiteConfig({ legacyPaths: { tags: { 42: 't-bowl' } } })
    try {
      expect(collection.FACETS.type.canonical('42')).toBe('t-bowl')
      expect(collection.FACETS.type.canonical('t-bowl')).toBe('t-bowl')
      expect(collection.tagLabel('42')).toBe('Bowl')
      expect(collection.tagId('99')).toBeNull()
    } finally {
      setSiteConfig({})
    }
    expect(collection.tagLabel('nope')).toBe('nope')
  })

  it("reads a `source: 'site'` timeline row as the site's own chronology", () => {
    expect(isSiteTimeline({ source: 'site' })).toBe(true)
    expect(isSiteTimeline({ source: 'thg_local' })).toBe(true)
    expect(isSiteTimeline({ source: 'mwnf3' })).toBe(false)
    expect(isSiteTimeline(null)).toBe(false)
  })
})

describe('the legacy country code', () => {
  it('is one table, the data layer\'s, read by the collection and the timeline alike', () => {
    const data = makeData()
    expect(data.countryIdForCode('eg')).toBe('c-eg')
    expect(data.countryIdForCode('c-eg')).toBe('c-eg')
    expect(data.countryIdForCode('all')).toBeNull()
    expect(data.countryIdForCode('zz')).toBeNull()
    expect(data.countryLabel('c-sy')).toBe('Syria')
    const collection = useExhibitionCollection(data)
    expect(collection.countryIdForCode).toBe(data.countryIdForCode)
    expect(useExhibitionTimeline(data, collection).countryIdForCode).toBe(data.countryIdForCode)
  })
})

describe('useExhibitionPartner', () => {
  const data = makeData()
  const partner = useExhibitionPartner(data)

  it('the list spec excludes a hidden partner and groups by country', () => {
    expect(partner.partnerListSpec.scope({ id: 'hidden-1' })).toBe(false)
    expect(partner.partnerListSpec.scope({ id: 'p-1' })).toBe(true)
    expect(partner.partnerListSpec.group).toEqual({ tier: false, order: 'country' })
  })

  it('the profile spec has no fields, no citation, no related', () => {
    expect(partner.partnerSheetSpec.fields).toBeUndefined()
    expect(partner.partnerSheetSpec.citation).toBe(false)
    expect(partner.partnerSheetSpec.related).toBe(false)
  })
})

describe('useExhibitionSheet', () => {
  const data = makeData()
  const sheet = useExhibitionSheet(data)

  it('keeps the holding-museum row for holder text with no partner in the package', () => {
    const museumField = sheet.itemSheet.fields.find((f) => f.key === 'museum')
    expect(museumField.render).toBe('custom')
    expect(museumField.value({ record: items.value[0], text: { holder: 'Museum One' } })).toBe('p-1')
    const orphan = { ...items.value[0], partner_id: null }
    expect(museumField.value({ record: orphan, text: { holder: 'A private collection' } })).toBe('A private collection')
    expect(museumField.value({ record: orphan, text: {} })).toBe('')
  })

  it("prints legacy's free-text Period / Dynasty line, and the artist's life data under the artist", () => {
    const field = (key) => sheet.itemSheet.fields.find((f) => f.key === key)
    const record = { ...items.value[0], artist_names: ['A. Potter'] }
    const text = { dynasty: 'Mamluk period', artist: 'A. Potter', artist_birthdate: '1520', artist_deathplace: 'Cairo' }
    expect(field('dynasty').value({ record, language: 'en', text })).toBe('Mamluk period')
    expect(field('dynasty').value({ record, language: 'en', text: {} })).toBe('')
    expect(field('artist').value({ record, text })).toBe('A. Potter  \n1520 - Cairo')
    expect(field('artist').value({ record, text: { ...text, artist: 'Inconnu' } })).toBe('Inconnu  \n1520 - Cairo')
  })

  it("prints a monument under legacy's monument labels, with its responsible institution and its history", () => {
    const rows = (record, text) => sheetRows(sheet.itemSheet.fields, { record, text, language: 'en' })
    const monument = { ...items.value[0], type: 'monument' }
    const text = {
      name: 'Beaufort Castle', alternate_name: "Qal'at al-Shaqif", dates: '12th century', type: 'Palatial architecture',
      institution: 'Directorate General of Antiquities', architects: 'Unknown', history: 'Built after 1139.',
      method_for_datation: 'Inscriptions', copyright: 'MWNF',
    }
    const shown = rows(monument, text)
    expect(shown.map((r) => r.label)).toEqual([
      'sheet.dxa.monumentName', 'sheet.dxa.monumentAlsoKnownAs', 'sheet.field.location', 'sheet.dxa.responsibleInstitution',
      'sheet.field.dateOfMonument', 'sheet.dxa.monumentArtists', 'sheet.dxa.monumentType', 'sheet.field.inventoryNumber', 'sheet.field.history',
      'sheet.field.monumentDatationMethod', 'sheet.dxa.monumentCopyrightInformation',
    ])
    expect(shown.find((r) => r.key === 'museum')).toBeUndefined()
    // A Sharing History monument has the institution as its holder text.
    expect(rows(monument, { holder: 'The Lebanese University' }).find((r) => r.key === 'institution').value).toBe('The Lebanese University')
    // An Islamic Art monument names its architects as legacy did.
    expect(rows({ ...monument, project_id: 'proj-isl' }, text).some((r) => r.label === 'sheet.field.architects')).toBe(true)
  })

  it("keeps an object's labels, its holding museum, and legacy's order of the method rows", () => {
    const shown = sheetRows(sheet.itemSheet.fields, {
      record: items.value[0], language: 'en',
      text: { name: 'Bowl', dates: '10th century', type: 'Bowl', obtention: 'Purchase', method_for_datation: 'Style', copyright: 'MWNF' },
    })
    expect(shown.map((r) => r.label)).toEqual([
      'sheet.field.name', 'sheet.field.location', 'sheet.field.holdingMuseum', 'sheet.field.date', 'sheet.field.type',
      'sheet.field.inventoryNumber', 'sheet.field.datationMethod', 'sheet.field.obtentionMethod', 'sheet.field.copyrightInformation',
    ])
  })

  it('the citation carries a project line, unlike the gallery shape', () => {
    expect(sheet.itemSheet.citation.project(items.value[0], { language: 'en' })).toBe('The Use of Colours in Art')
    expect(sheet.itemSheet.citation.permalink).toBe(false)
  })

  it('the related heading and action label are the exhibition\'s own entry names', () => {
    expect(sheet.itemSheet.related.heading).toBe('exhibition.related.objects')
    expect(sheet.itemSheet.related.actionLabel).toBe('catalogue.results.seeDatabaseEntry')
  })
})

describe('useExhibitionItemDetail', () => {
  function detailFor(exhibitionOverrides) {
    const data = makeData(exhibitionOverrides)
    const timeline = useExhibitionTimeline(data, useExhibitionCollection(data))
    return useExhibitionItemDetail(data, timeline).itemDetail
  }

  it('is the field sheet, plus the blocks the item view reads', () => {
    const detail = detailFor()
    expect(detail.fields.find((f) => f.key === 'museum')).toBeTruthy()
    expect(detail.related.heading).toBe('exhibition.related.objects')
    expect(detail.related.title).toBe('record.related.title')
    expect(detail.notice.label).toBe('partner.item.explorePartnerNote')
  })

  it("reads the chip and the notice from the site's config, and gives a record with no project the Explore chip", () => {
    setSiteConfig({ projectColors: { 'proj-a': 'mwnf-chip--EXH' }, noticeProjects: ['proj-b'] })
    const detail = detailFor()
    expect(detail.sourceDatabase.chipClass(items.value[0])).toBe('mwnf-chip--EXH')
    expect(detail.sourceDatabase.chipClass(items.value[1])).toBe('mwnf-chip--Explore')
    expect(detail.sourceDatabase.chipClass({ project_id: 'proj-unknown' })).toBeNull()
    expect(detail.related.outsideChip({ project_id: 'proj-a' })).toBe('mwnf-chip--EXH')
    expect(detail.notice.show({ project_id: 'proj-b' })).toBe(true)
    expect(detail.notice.show(items.value[0])).toBe(false)
  })

  it("reads the record's own notice flag first (inventory-app pass 6)", () => {
    setSiteConfig({ noticeProjects: ['proj-b'] })
    const detail = detailFor()
    expect(detail.notice.show({ project_id: 'proj-b', notice: false })).toBe(false)
    expect(detail.notice.show({ project_id: 'proj-x', notice: true })).toBe(true)
    expect(detail.notice.show({ project_id: 'proj-b' })).toBe(true)
  })

  it('links the museum unless the partner is hidden', () => {
    const detail = detailFor()
    expect(detail.museum.route('p-1')).toEqual({ name: 'partner', params: { id: 'p-1' } })
    expect(detail.museum.route('not-in-package')).toBeNull()
  })

  it('withholds the timeline popout when the exhibition has no chronology or the item no date', () => {
    const ctx = { t: (key) => key }
    expect(detailFor({ has_timeline: false, has_country_timeline: false }).related.timeline(items.value[0], ctx)).toBeNull()
    expect(detailFor({ has_timeline: true, has_country_timeline: true }).related.timeline(items.value[1], ctx)).toBeNull()
  })

  it('sends the "search this period" link under the timeline controls\' own keys only (inventory-app#2022)', () => {
    const ctx = { t: (key) => key }
    const country = detailFor({ has_timeline: true, has_country_timeline: true }).related.timeline(items.value[0], ctx)
    expect(country.defaultCountry()).toBe('c-eg')
    expect(country.countries[0]).toEqual({ value: 'all', label: 'timeline.form.allCountries' })
    expect(country.events('c-eg').map((e) => e.id)).toEqual(['ev1'])
    // The popout shows the item's own years; only the link rounds them out
    // to centuries, as legacy's did.
    expect(country.range).toEqual([900, 950])
    expect(country.searchTo('c-eg', country.range)).toEqual({ name: 'timeline-results', query: { country: 'c-eg', begin: 900, end: 1000 } })

    // The exhibition's own chronology has no country control: the link
    // carries no country the results page would ignore.
    const local = detailFor({ has_timeline: true, has_country_timeline: false }).related.timeline(of1400, ctx)
    expect(local.searchTo('all', local.range)).toEqual({ name: 'timeline-results', query: { begin: 1300, end: 1500 } })
  })

  it("looks for events in the item's own years, not its centuries (The Hijaz Railway's Fairouz)", () => {
    const ctx = { t: (key) => key }
    // Egypt's ev1 (900–950) falls in the 10th century but not in 960–990.
    const late = { ...items.value[0], id: 'item-late', start_date: 960, end_date: 990 }
    expect(detailFor({ has_timeline: true, has_country_timeline: true }).related.timeline(late, ctx)).toBeNull()
  })

  // A record of the 15th century, when the fixture's own chronology has its
  // two events (1400).
  const of1400 = { ...items.value[0], id: 'item-1400', start_date: 1350, end_date: 1450 }

  it('draws the popout from the exhibition\'s own chronology with both timeline flags off, as legacy\'s sheet did', () => {
    const ctx = { t: (key) => key }
    const timeline = detailFor({ has_timeline: false, has_country_timeline: false }).related.timeline(of1400, ctx)
    expect(timeline.events('all').map((e) => e.id)).toEqual(['ev6', 'ev5'])
  })

  it('withholds the popout when no event falls in the item\'s period', () => {
    const ctx = { t: (key) => key }
    expect(detailFor({ has_timeline: true, has_country_timeline: false }).related.timeline(items.value[0], ctx)).toBeNull()
  })
})