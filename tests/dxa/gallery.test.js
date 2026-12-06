import { computed, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { useGalleryCollection } from '../../src/dxa/gallery/useGalleryCollection.js'
import { useGalleryTimeline } from '../../src/dxa/gallery/useGalleryTimeline.js'
import { useGalleryPartner } from '../../src/dxa/gallery/useGalleryPartner.js'
import { useGallerySheet } from '../../src/dxa/gallery/useGallerySheet.js'
import { useGalleryItemDetail } from '../../src/dxa/gallery/useGalleryItemDetail.js'
import { setSiteConfig } from '../../src/siteConfig.js'
import { useLegacyCountryCodes } from '../../src/dxa/countryCodes.js'

// The gallery family's spec composables, over a small hand-built `data`
// object shaped like the return value of `useGalleryData()` — no data
// package required, so these tests read as plainly as the specs themselves.

const countries = ref([
  { id: 'c-eg', code: 'eg', iso_code: 'EG', internal_name: 'Egypt' },
  { id: 'c-sy', code: 'sy', iso_code: 'SY', internal_name: 'Syria' },
])
const countryById = computed(() => new Map(countries.value.map((c) => [c.id, c])))

const tags = ref([
  { id: 't-bowl', category: 'type', legacy_tag_id: '42', label: 'Bowl' },
  { id: 't-ceramic', category: 'material', legacy_tag_id: '7', label: 'Ceramic' },
])
const tagById = computed(() => new Map(tags.value.map((t) => [t.id, t])))

const partners = ref([{ id: 'p-1', internal_name: 'Museum One' }])
const partnerById = computed(() => new Map(partners.value.map((p) => [p.id, p])))

const dynasties = ref([{ id: 'dyn-1', internal_name: 'Fatimid' }])

const items = ref([
  {
    id: 'item-1', internal_name: 'Bowl', country_id: 'c-eg', partner_id: 'p-1',
    tag_ids: ['t-bowl', 't-ceramic'], start_date: 900, end_date: 950, project_id: 'proj-a',
    owner_reference: 'INV-1', artist_names: ['A. Potter'], images: [{ url: 'bowl.jpg' }],
    dynasty_ids: ['dyn-1'],
  },
  {
    id: 'item-2', internal_name: 'Lamp', country_id: 'c-sy', partner_id: 'p-1',
    tag_ids: [], start_date: null, end_date: null, project_id: null,
    owner_reference: 'INV-2', artist_names: [], images: [], dynasty_ids: [],
  },
])

const translationsByLang = {
  en: { 'item-1': { name: 'Glazed *bowl*', dates: '10th century', location: 'Cairo' }, 'item-2': { name: 'Lamp' } },
}
const dynastyTranslations = { en: { 'dyn-1': { name: 'Fatimid dynasty' } } }

const timelines = ref([{ id: 'tl-eg', country_id: 'c-eg', backward_compatibility: 'mwnf3:hcr:country:eg' }])

const manifest = { projects: { 'proj-a': { name: { en: 'Discover Carpet Art' } } } }

function makeData() {
  const labelOf = (entity, id) => {
    if (!id) return ''
    if (entity === 'countries') return countryById.value.get(id)?.internal_name ?? id
    if (entity === 'partners') return partnerById.value.get(id)?.internal_name ?? id
    if (entity === 'items') return translationsByLang.en[id]?.name?.replace(/\*/g, '') ?? id
    return id
  }
  return {
    manifest,
    defaultLang: 'en',
    tr: (entity, id, lang = 'en') => translationsByLang[lang]?.[id] ?? {},
    translations: (entity, lang) => (entity === 'dynasties' ? (dynastyTranslations[lang] ?? {}) : {}),
    mdInline: (s) => String(s).replace(/\*/g, ''),
    mdStrip: (s) => String(s).replace(/\*/g, ''),
    labelOf,
    itemRoute: (item) => ({ name: 'item', params: { id: item.id } }),
    countries,
    tags,
    countryById,
    tagById,
    partnerById,
    timelines,
    items,
    loadTranslations: () => {},
    // What useGalleryData() adds over the lists above.
    ...useLegacyCountryCodes({ countries, countryById, timelines, labelOf }),
  }
}

const t = (key) => key

describe('useGalleryCollection', () => {
  const data = makeData()
  const collection = useGalleryCollection(data)

  it('builds a tile with the source-project line from the manifest', () => {
    const tile = collection.tile(items.value[0], t)
    expect(tile.id).toBe('item-1')
    expect(tile.name).toBe('Glazed bowl')
    expect(tile.meta).toContain('catalogue.results.forProject Discover Carpet Art')
    expect(tile.to).toEqual({ name: 'item', params: { id: 'item-1' } })
  })

  it('still prints the project line, empty, for a record with no project — unlike the exhibition shape', () => {
    const tile = collection.tile(items.value[1], t)
    expect(tile.meta).toContain('catalogue.results.forProject ')
  })

  it('resolves a country facet value by its legacy two-letter code', () => {
    expect(collection.countryIdForCode('eg')).toBe('c-eg')
    expect(collection.countryIdForCode('zz')).toBeNull()
  })

  it('keys a tag facet by the tag id, and reads a legacy value through the site list', () => {
    expect(collection.FACETS.type.values(items.value[0])).toEqual(expect.arrayContaining(['t-bowl']))
    expect(collection.tagId('t-bowl')).toBe('t-bowl')
    expect(collection.tagLabel('t-bowl')).toBe('Bowl')
    expect(collection.tagId('42')).toBeNull()
    setSiteConfig({ legacyPaths: { tags: { 42: 't-bowl' } } })
    try {
      expect(collection.FACETS.type.canonical('42')).toBe('t-bowl')
      expect(collection.tagLabel('42')).toBe('Bowl')
    } finally {
      setSiteConfig({})
    }
    expect(collection.tagLabel('nope')).toBe('nope')
  })

  it('reads the country facet off an item through its inventory country id', () => {
    expect(collection.FACETS.country.values(items.value[0])).toBe('eg')
    expect(collection.FACETS.country.label('eg')).toBe('Egypt')
  })

  it('breaks a tie by the sort_key the package ships, never by the legacy key (pass 8)', () => {
    const a = { country_id: 'c-eg', partner_id: 'p-1', backward_compatibility: 'mwnf3:objects:ISL:eg:Mus01:2', sort_key: 5 }
    const b = { country_id: 'c-eg', partner_id: 'p-1', backward_compatibility: 'mwnf3:objects:ISL:eg:Mus01:10', sort_key: 3 }
    expect(collection.legacyOrder(a, b)).toBeGreaterThan(0)
    const { sort_key: _a, ...oldA } = a
    const { sort_key: _b, ...oldB } = b
    expect(collection.legacyOrder(oldA, oldB)).toBe(0)
  })

  it('the results spec declares the containment date rule and nine-a-page paging', () => {
    expect(collection.collectionResults.dates).toEqual({ mode: 'contain', begin: 'from', end: 'to' })
    expect(collection.collectionResults.pageSize).toBe(9)
  })
})

describe('useGalleryTimeline', () => {
  const data = makeData()
  const collection = useGalleryCollection(data)
  const timeline = useGalleryTimeline(data, collection)

  it('resolves a country id from its legacy chronology code', () => {
    expect(timeline.countryIdForCode('eg')).toBe('c-eg')
    expect(timeline.countryIdForCode('all')).toBeNull()
  })

  it('names a country the chronology carries', () => {
    expect(timeline.countryLabel('c-eg')).toBe('Egypt')
  })

  it('counts the member items overlapping a period', () => {
    expect(timeline.timelineGalleryItems({ country: 'eg', begin: '850', end: '1000' }).length).toBe(1)
    expect(timeline.timelineGalleryItems({}).length).toBe(1) // only item-1 is dated
  })

  it('the results spec carries the country/period controls and the gallery cross-link', () => {
    expect(timeline.timelineResults.route).toBe('timeline-results')
    expect(timeline.timelineResults.controls.map((c) => c.key)).toEqual(['country', 'begin', 'end'])
    expect(timeline.timelineResults.gallery.route).toBe('timeline-gallery')
  })

  it('the gallery-page spec scopes on the same country/period join, nine a page', () => {
    expect(timeline.timelineGallery.pageSize).toBe(9)
    expect(timeline.timelineGallery.scope(items.value[0], { country: 'eg' })).toBe(true)
    expect(timeline.timelineGallery.scope(items.value[1], { country: 'eg' })).toBe(false)
  })
})

describe('useGalleryPartner', () => {
  const data = makeData()
  const collection = useGalleryCollection(data)
  const partner = useGalleryPartner(data, collection)

  it('the list spec groups by country with no tiers, A-Z toggle on', () => {
    expect(partner.partnerList.group).toEqual({ tier: false, order: 'country' })
    expect(partner.partnerList.orderToggle).toBe(true)
    expect(partner.partnerList.label('c-eg')).toBe('Egypt')
  })

  it('the profile spec carries no fields and no citation/related sections', () => {
    expect(partner.partnerSheet.fields).toEqual([])
    expect(partner.partnerSheet.citation).toBe(false)
    expect(partner.partnerSheet.related).toBe(false)
  })

  it('the objects-page spec reuses the collection tile, nine a page', () => {
    expect(partner.partnerObjects.pageSize).toBe(9)
    expect(partner.partnerObjects.record(items.value[0], { t }).id).toBe('item-1')
  })
})

describe('useGallerySheet', () => {
  const data = makeData()
  const sheet = useGallerySheet(data)

  it('declares the legacy field order, with the holding museum as a custom row', () => {
    const keys = sheet.itemSheet.fields.map((f) => f.key)
    expect(keys[0]).toBe('name')
    expect(keys).toContain('museum')
    const museumField = sheet.itemSheet.fields.find((f) => f.key === 'museum')
    expect(museumField.render).toBe('custom')
  })

  it('keeps the holding-museum row for holder text with no partner in the package', () => {
    const museumField = sheet.itemSheet.fields.find((f) => f.key === 'museum')
    // The partner is in the package: the row carries its id.
    expect(museumField.value({ record: items.value[0], text: { holder: 'Museum One, Cairo' } })).toBe('p-1')
    // It is not: the row carries the holder text, and stays.
    const orphan = { ...items.value[0], partner_id: 'p-missing' }
    expect(museumField.value({ record: orphan, text: { holder: 'A private collection' } })).toBe('A private collection')
    expect(museumField.value({ record: orphan, text: {} })).toBe('')
  })

  it('resolves the dynasty names field from the translated dynasty list', () => {
    const dynastyField = sheet.itemSheet.fields.find((f) => f.key === 'dynasty')
    const ctx = { record: items.value[0], language: 'en' }
    expect(dynastyField.value(ctx)).toBe('Fatimid dynasty')
  })

  it('shows no linked dynasty name in a language the dynasty has none in, as dxa-api did', () => {
    const dynastyField = sheet.itemSheet.fields.find((f) => f.key === 'dynasty')
    expect(dynastyField.value({ record: items.value[0], language: 'fr', text: {} })).toBe('')
  })

  it("shows a picture's caption and credits in the sheet's language only", () => {
    const record = {
      ...items.value[0],
      images: [{
        url: 'u', display_order: 1,
        captions: { el: 'Λεζάντα' }, photographers: { el: 'Φωτογράφος' }, copyrights: { el: 'Μουσείο Μπενάκη' },
        photographer: 'Φωτογράφος', copyright: 'Μουσείο Μπενάκη',
      }],
    }
    expect(sheet.itemSheet.media(record, { language: 'en' })[0]).toMatchObject({ caption: '', photographer: '', copyright: '' })
    expect(sheet.itemSheet.media(record, { language: 'el' })[0]).toMatchObject({ caption: 'Λεζάντα', photographer: 'Φωτογράφος', copyright: 'Μουσείο Μπενάκη' })
  })

  it('reads the flat picture credits of a package exported before the per-language maps', () => {
    const record = { ...items.value[0], images: [{ url: 'u', display_order: 1, captions: {}, photographer: 'P', copyright: 'C' }] }
    expect(sheet.itemSheet.media(record, { language: 'fr' })[0]).toMatchObject({ photographer: 'P', copyright: 'C' })
  })

  it('reads no credits across languages', () => {
    expect(sheet.itemSheet.attribution).toBeUndefined()
  })

  it("prints legacy's free-text Period / Dynasty line over the linked names", () => {
    const dynastyField = sheet.itemSheet.fields.find((f) => f.key === 'dynasty')
    const ctx = { record: items.value[0], language: 'en', text: { dynasty: 'Fatimid period, 10th century' } }
    expect(dynastyField.value(ctx)).toBe('Fatimid period, 10th century')
    expect(dynastyField.value({ ...ctx, text: { dynasty: '' } })).toBe('Fatimid dynasty')
  })

  it("puts the artist's life data on a line under the artist, as DatabaseItem.vue did", () => {
    const artistField = sheet.itemSheet.fields.find((f) => f.key === 'artist')
    const text = { artist: 'A. Potter', artist_birthdate: '1520', artist_birthplace: 'Iznik', artist_deathdate: '1580' }
    expect(artistField.value({ record: items.value[0], text })).toBe('A. Potter  \n1520, Iznik - 1580')
    expect(artistField.value({ record: items.value[0], text: { artist: 'A. Potter' } })).toBe('A. Potter')
    expect(artistField.value({ record: items.value[1], text: {} })).toBe('')
  })

  it("names a Sharing History record's artist in the page's language, with the life data", () => {
    const artistField = sheet.itemSheet.fields.find((f) => f.key === 'artist')
    const record = { ...items.value[1], artist_names: ['Unknown'] }
    expect(artistField.value({ record, text: { artist: 'Inconnu', artist_birthdate: '1850' } })).toBe('Inconnu  \n1850')
    expect(artistField.value({ record, text: {} })).toBe('')
  })

  it('citation has no permalink and no per-project line, unlike the exhibition shape', () => {
    expect(sheet.itemSheet.citation).toEqual({ permalink: false, heading: 'record.citation.ofThisPage' })
    expect(sheet.itemSheet.citation.project).toBeUndefined()
  })

  it('the related tile carries the country and a stripped justification', () => {
    const tile = sheet.itemSheet.related.record({ record: items.value[1], justification: '*Same workshop*' })
    expect(tile.meta).toEqual(['Syria', 'Same workshop'])
  })
})

describe('useGalleryItemDetail', () => {
  // `events`: what the timeline answers for any query (the fixture has no events).
  function detail(events = null) {
    const data = {
      ...makeData(),
      dynastyById: computed(() => new Map(dynasties.value.map((d) => [d.id, d]))),
      partnerRoute: (partner) => ({ name: 'partner', params: { id: partner.id } }),
    }
    const timeline = useGalleryTimeline(data, useGalleryCollection(data))
    const withEvents = events
      ? {
          ...timeline,
          timelineEvents: {
            ...timeline.timelineEvents,
            countries: computed(() => [{ value: 'all', label: null }, { value: 'eg', label: 'Egypt' }]),
            findEvents: (query) => events(query),
          },
        }
      : timeline
    return useGalleryItemDetail(data, withEvents).itemDetail
  }

  it('is the field sheet, plus the blocks the item view reads, under the gallery entries', () => {
    const d = detail()
    expect(d.fields.length).toBeGreaterThan(0)
    expect(d.related.title).toBe('record.related.title')
    expect(d.related.notInPackageLabel).toBe('gallery.results.notInThisGallery')
    expect(d.notice.label).toBe('partner.item.explorePartnerNote')
  })

  it("reads the chips and the notice from the site's config, lazily", () => {
    const d = detail()
    setSiteConfig({ projectColors: { 'proj-a': 'mwnf-chip--DCA' }, noticeProjects: ['proj-e'] })
    expect(d.sourceDatabase.chipClass(items.value[0])).toBe('mwnf-chip--DCA')
    expect(d.sourceDatabase.chipClass(items.value[1])).toBeNull()
    expect(d.related.outsideChip({ project_id: 'proj-a' })).toBe('mwnf-chip--DCA')
    expect(d.notice.show({ project_id: 'proj-e' })).toBe(true)
  })

  it("reads the record's own notice flag first (inventory-app pass 3)", () => {
    const d = detail()
    setSiteConfig({ noticeProjects: ['proj-e'] })
    expect(d.notice.show({ project_id: 'proj-e', notice: false })).toBe(false)
    expect(d.notice.show({ project_id: 'proj-x', notice: true })).toBe(true)
    expect(d.notice.show({ project_id: 'proj-e' })).toBe(true)
  })

  it('links the museum when the package carries the partner', () => {
    const d = detail()
    expect(d.museum.route('p-1')).toEqual({ name: 'partner', params: { id: 'p-1' } })
    expect(d.museum.route('p-unknown')).toBeNull()
  })

  it("offers the timeline only when the record's own country has events in its own range (N10)", () => {
    expect(detail().related.timeline(items.value[0], { t })).toBeNull()
    const asked = []
    const popout = detail((query) => { asked.push(query); return [{ id: 'e1' }] }).related.timeline(items.value[0], { t })
    expect(popout).not.toBeNull()
    expect(asked[0]).toEqual({ country: 'eg', begin: 900, end: 950 })
  })

  it('offers a dynasty popout only for a dynasty with a history, and no timeline for an undated item', () => {
    const d = detail(() => [{ id: 'e1' }])
    expect(d.related.dynasties(items.value[0], 'en')).toBeNull()
    expect(d.related.timeline(items.value[1], { t })).toBeNull()
    const popout = d.related.timeline(items.value[0], { t })
    expect(popout.range).toEqual([900, 1000])
    expect(popout.searchTo('eg', [900, 1000])).toEqual({ name: 'timeline-results', query: { country: 'eg', begin: 900, end: 1000 } })
  })
})
describe('countryUrlCode (W1r, pass 8)', () => {
  afterEach(() => setSiteConfig({}))

  it('reads the ISO code the package ships, lowercased, never the legacy code', async () => {
    const { countryUrlCode } = await import('../../src/dxa/countryCodes.js')
    expect(countryUrlCode({ id: 'are', code: 'ua', iso_code: 'AE' })).toBe('ae')
    expect(countryUrlCode({ id: 'egy', code: 'eg' })).toBeNull()
    expect(countryUrlCode(null)).toBeNull()
  })

  it("resolves the ISO code, and a legacy code only through the site's fixed list", () => {
    const list = ref([{ id: 'are', code: 'ua', iso_code: 'AE' }])
    const byId = computed(() => new Map(list.value.map((c) => [c.id, c])))
    const { countryIdForCode } = useLegacyCountryCodes({ countries: list, countryById: byId, timelines: ref([]), labelOf: () => '' })
    expect(countryIdForCode('ae')).toBe('are')
    expect(countryIdForCode('ua')).toBeNull()
    setSiteConfig({ legacyPaths: { countries: { ua: 'are' } } })
    expect(countryIdForCode('ua')).toBe('are')
  })

  it("reads a legacy code in a gallery link, from the site's fixed list, as the country's ISO code", () => {
    setSiteConfig({ legacyPaths: { countries: { uk: 'gbr' } } })
    const list = ref([{ id: 'gbr', code: 'uk', iso_code: 'gb' }, { id: 'egy', code: 'eg', iso_code: 'eg' }])
    const byId = computed(() => new Map(list.value.map((c) => [c.id, c])))
    const data = { ...makeData(), countries: list, countryById: byId, timelines: ref([]) }
    Object.assign(data, useLegacyCountryCodes({ countries: list, countryById: byId, timelines: ref([]), labelOf: () => '' }))
    const { FACETS } = useGalleryCollection(data)
    expect(FACETS.country.canonical('uk')).toBe('gb')
    expect(FACETS.country.canonical('gb')).toBe('gb')
    expect(FACETS.country.canonical('zz')).toBeNull()
  })
})
