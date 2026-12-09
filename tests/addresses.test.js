import { afterEach, describe, expect, it } from 'vitest'
import { buildAddress, localAddress, parseSiteAddress, setAddressLanguage, siteAddress, siteBase } from '../src/addresses.js'
import { findHandBuiltAddresses } from '../src/testing/index.js'
import { legacyAddressUrl } from '../src/legacyAddresses.js'

// ADR 009: one builder for every address of every site.
const site = { site: { origin: 'https://museumwithnofrontiers.github.io/islamicart/' } }

afterEach(() => setAddressLanguage(null))

describe('siteAddress', () => {
  it('builds an address on this site, with the visitor\'s language as the prefix', () => {
    setAddressLanguage('fr')
    expect(siteAddress({ path: '/item/ataifor-bowl-9fd48483' }, site)).toBe(
      'https://museumwithnofrontiers.github.io/islamicart/#/fr/item/ataifor-bowl-9fd48483',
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
    expect(siteAddress({ site: 'travels', path: '/trail/06c4a15f?tab=its&lang=en' }, site)).toBe(
      'https://museumwithnofrontiers.github.io/travels/#/en/trail/06c4a15f?tab=its',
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
    expect(parseSiteAddress('https://x.org/islamicart/#/fr/item/a-9fd48483?page=2')).toEqual({
      base: 'https://x.org/islamicart',
      lang: 'fr',
      path: '/item/a-9fd48483?page=2',
    })
    expect(buildAddress({ base: 'https://x.org/a/', path: '/b' })).toBe('https://x.org/a/#/b')
  })

  it('gives an exporter the new address of a legacy one', () => {
    expect(legacyAddressUrl('https://travels.museumwnf.org/travel_et_trailDetail.php?id=IAM;dz;1;en&fl=its')).toBe(
      'https://museumwithnofrontiers.github.io/travels/#/en/trail/06c4a15f?tab=its',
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
