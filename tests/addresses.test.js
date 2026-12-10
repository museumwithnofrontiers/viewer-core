import { afterEach, describe, expect, it } from 'vitest'
import { buildAddress, localAddress, parseSiteAddress, setAddressLanguage, siteAddress, siteBase, siteLink } from '../src/addresses.js'
import { findHandBuiltAddresses } from '../src/testing/index.js'
import { legacyAddressUrl } from '../src/legacyAddresses.js'

// ADR 009: one builder for every address of every site.
const site = { site: { origin: 'https://museumwithnofrontiers.github.io/islamicart/' } }

afterEach(() => setAddressLanguage(null))

describe('siteAddress', () => {
  it('builds an address on this site, with the visitor\'s language as the prefix', () => {
    setAddressLanguage('fr')
    expect(siteAddress({ path: '/item/ataifor-bowl-9b4f89d0' }, site)).toBe(
      'https://museumwithnofrontiers.github.io/islamicart/#/fr/item/ataifor-bowl-9b4f89d0',
    )
    expect(siteAddress({ path: '/' }, site)).toBe('https://museumwithnofrontiers.github.io/islamicart/#/fr/')
  })

  it('builds an address on another site by its slug, beside this one', () => {
    expect(siteAddress({ site: 'galleries', path: '/galleries', lang: 'ar' }, site)).toBe(
      'https://museumwithnofrontiers.github.io/galleries/#/ar/galleries',
    )
    expect(siteBase('galleries', {})).toBe('https://museumwithnofrontiers.github.io/galleries')
  })

  it('leaves the language to the target site with lang: null', () => {
    setAddressLanguage('fr')
    expect(siteAddress({ site: 'search', path: '/', query: { q: 'bowl' }, lang: null }, site)).toBe(
      'https://museumwithnofrontiers.github.io/search/#/?q=bowl',
    )
  })

  it('moves a ?lang= into the prefix and keeps the rest of the query', () => {
    expect(siteAddress({ site: 'travels', path: '/trail/62d75351?tab=its&lang=en' }, site)).toBe(
      'https://museumwithnofrontiers.github.io/travels/#/en/trail/62d75351?tab=its',
    )
  })

  it('builds a link inside the site, relative to the page', () => {
    expect(localAddress({ path: '/about' })).toBe('#/about')
    setAddressLanguage('ar')
    expect(localAddress({ path: '/about' })).toBe('#/ar/about')
    expect(localAddress({ path: '/', query: { q: 'x' } })).toBe('#/ar/?q=x')
  })

  it('refuses a slug that is not one', () => {
    expect(siteAddress({ site: '../evil', path: '/' }, site)).toBeNull()
  })

  it('reads an address back', () => {
    expect(parseSiteAddress('https://x.org/islamicart/#/fr/item/a-9b4f89d0?page=2')).toEqual({
      base: 'https://x.org/islamicart',
      lang: 'fr',
      path: '/item/a-9b4f89d0?page=2',
    })
    expect(buildAddress({ base: 'https://x.org/a/', path: '/b' })).toBe('https://x.org/a/#/b')
  })

  it('gives an exporter the new address of a legacy one', () => {
    expect(legacyAddressUrl('https://travels.museumwnf.org/travel_et_trailDetail.php?id=IAM;dz;1;en&fl=its')).toBe(
      'https://museumwithnofrontiers.github.io/travels/#/en/trail/62d75351?tab=its',
    )
    expect(legacyAddressUrl('https://islamicart.museumwnf.org/database.php', { lang: 'ar' })).toBe(
      'https://museumwithnofrontiers.github.io/islamicart/#/ar/database',
    )
  })
})

describe('findHandBuiltAddresses', () => {
  it('finds a route glued to a base, or a literal #/ address, outside comments', () => {
    const found = findHandBuiltAddresses({
      'a.js': "const a = `${parent}/#/item/${id}`\n// `${parent}/#/shown/in/a/comment`\nconst b = '#/partners'\nif (hash !== '#/') {}",
    })
    expect(found.map((entry) => entry.line)).toEqual([1, 3])
  })

  it('finds none in viewer-core itself', async () => {
    const sources = import.meta.glob('../src/**/*.{js,vue}', { query: '?raw', import: 'default', eager: true })
    expect(findHandBuiltAddresses(sources)).toEqual([])
  })
})

// ADR 009: a link to one of the sites that the site does not build itself (a
// data package's url, a text's link) carries the visitor's language and names
// its record by short id.
describe('siteLink', () => {
  const GH = 'https://museumwithnofrontiers.github.io'
  const UUID = '5759d9cd-8272-5ef6-8d47-591a7af392bc'

  it("gives a link to another site the visitor's language and the record's short id", () => {
    setAddressLanguage('fr')
    expect(siteLink(`${GH}/carpets/#/item/${UUID}`, {}, site)).toBe(`${GH}/carpets/#/fr/item/7af392bc`)
    expect(siteLink(`${GH}/publications/#/publication/${UUID}/en`, {}, site)).toBe(`${GH}/publications/#/fr/publication/7af392bc/en`)
    expect(siteLink(`${GH}/baroqueart/#/exhibitions`, {}, site)).toBe(`${GH}/baroqueart/#/fr/exhibitions`)
    expect(siteLink(`${GH}/galleries/#/`, {}, site)).toBe(`${GH}/galleries/#/fr/`)
    expect(siteLink(`${GH}/galleries/index.html#/galleries`, {}, site)).toBe(`${GH}/galleries/index.html#/fr/galleries`)
  })

  it('gives a link inside the site the language too', () => {
    setAddressLanguage('ar')
    expect(siteLink('#/about', {}, site)).toBe('#/ar/about')
    expect(siteLink(`${GH}/islamicart/#/partners`, {}, site)).toBe(`${GH}/islamicart/#/ar/partners`)
  })

  it('keeps a language the link names, and moves an old ?lang= into the prefix', () => {
    setAddressLanguage('fr')
    expect(siteLink(`${GH}/carpets/#/de/item/${UUID}?tab=a`, {}, site)).toBe(`${GH}/carpets/#/de/item/7af392bc?tab=a`)
    expect(siteLink(`${GH}/travels/#/trail/62d75351?tab=its&lang=en`, {}, site)).toBe(`${GH}/travels/#/en/trail/62d75351?tab=its`)
    expect(siteLink('#/themes?lang=it', {}, site)).toBe('#/it/themes')
  })

  it('leaves the query as written: a filter is the target site\'s to read', () => {
    setAddressLanguage('fr')
    expect(siteLink(`${GH}/search/#/?partner=${UUID}&q=a+b`, {}, site)).toBe(`${GH}/search/#/fr/?partner=${UUID}&q=a+b`)
    expect(siteLink(`${GH}/my-collection/#/add?site=islamicart&id=${UUID}`, {}, site)).toBe(`${GH}/my-collection/#/fr/add?site=islamicart&id=${UUID}`)
  })

  it('leaves alone any other link, and the language when none is known', () => {
    setAddressLanguage('fr')
    for (const href of ['https://www.museumwnf.org/about', 'https://example.org/islamicart/#/item/x', '#mwnf-content', 'mailto:a@b.c', `${GH}/`, '']) {
      expect(siteLink(href, {}, site)).toBe(href)
    }
    expect(siteLink(null, {}, site)).toBeNull()
    setAddressLanguage(null)
    expect(siteLink(`${GH}/carpets/#/item/${UUID}`, {}, site)).toBe(`${GH}/carpets/#/item/7af392bc`)
    expect(siteLink(`${GH}/carpets/#/item/${UUID}`, { lang: 'it' }, site)).toBe(`${GH}/carpets/#/it/item/7af392bc`)
  })
})
