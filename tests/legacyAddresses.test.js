import { describe, expect, it } from 'vitest'

import { LEGACY_SITES, legacyAddressRoute, legacyAddressTarget } from '../src/legacyAddresses.js'
import * as sites from '../src/legacySites.js'

describe('legacyAddressTarget', () => {
  it("names the new site and the route a legacy address lands on, with no site's origin needed", () => {
    expect(legacyAddressTarget('https://ceramics.museumwnf.org/collection')).toEqual({ slug: 'ceramics', route: '/collection' })
    expect(legacyAddressTarget('https://explore.museumwnf.org/themes/t-1/c-es')).toEqual({ slug: 'explore', route: '/themes/t-1/c-es' })
    expect(legacyAddressTarget('http://www.islamicart.museumwnf.org/database.php')).toEqual({ slug: 'islamicart', route: '/database' })
    expect(legacyAddressTarget('https://books.museumwnf.org/book/7/en')?.slug).toBe('publications')
    // The projects' "related database" link (inventory-app pass 12, item 2).
    expect(legacyAddressTarget('https://sharinghistory.museumwnf.org/database.php')).toEqual({ slug: 'sharinghistory', route: '/database' })
  })

  it('is null for anything that has no new address', () => {
    expect(legacyAddressTarget('https://example.org/')).toBeNull()
    expect(legacyAddressTarget('mailto:info@museumwnf.org')).toBeNull()
    expect(legacyAddressTarget('not an address')).toBeNull()
    expect(legacyAddressTarget(null)).toBeNull()
    expect(legacyAddressTarget('https://islamicart.museumwnf.org/no_such_page.php')).toBeNull()
  })

  it('is the table legacySites draws links through', () => {
    expect(sites.LEGACY_SITES).toBe(LEGACY_SITES)
    expect(sites.legacyAddressTarget).toBe(legacyAddressTarget)
    expect(sites.legacyAddressRoute).toBe(legacyAddressRoute)
  })
})
