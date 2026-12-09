import { describe, expect, it } from 'vitest'
import { mwnfLinks } from '../src/conventions.js'
import { myCollectionAddUrl, myCollectionEnabled } from '../src/myCollection.js'

const ID = 'a11b1d80-b600-57d0-8847-691e4f4f087c'

describe('mwnfLinks.myCollection', () => {
  it('is the My Collection site, its one address', () => {
    expect(mwnfLinks.myCollection).toBe('https://museumwithnofrontiers.github.io/my-collection/')
  })
})

describe('myCollectionAddUrl', () => {
  it('carries the site, the id and the language, and nothing else', () => {
    expect(myCollectionAddUrl({ id: ID, title: 'Bowl', picture: 'x' }, 'ceramics', 'ar')).toBe(
      `https://museumwithnofrontiers.github.io/my-collection/#/add?site=ceramics&id=${ID}&lang=ar`
    )
  })

  it('takes the id itself, in any case', () => {
    expect(myCollectionAddUrl(ID.toUpperCase(), 'islamicart', 'en')).toBe(
      `${mwnfLinks.myCollection}#/add?site=islamicart&id=${ID}&lang=en`
    )
  })

  it.each([
    [{ id: 'mwnf3:objects:ISL:eg:Mus01:12' }, 'ceramics', 'en'],
    [{}, 'ceramics', 'en'],
    [null, 'ceramics', 'en'],
    [ID, 'https://evil.test', 'en'],
    [ID, 'Ceramics', 'en'],
    [ID, '', 'en'],
    [ID, 'ceramics', 'javascript:'],
    [ID, 'ceramics', 'eng'],
    [ID, 'ceramics', undefined],
  ])('is null for %j on %j in %j', (record, site, lang) => {
    expect(myCollectionAddUrl(record, site, lang)).toBeNull()
  })
})

describe('myCollectionEnabled', () => {
  it('is off unless the site sets features.myCollection to true', () => {
    expect(myCollectionEnabled({})).toBe(false)
    expect(myCollectionEnabled({ features: { entities: [] } })).toBe(false)
    expect(myCollectionEnabled({ features: { myCollection: 'yes' } })).toBe(false)
    expect(myCollectionEnabled({ features: { myCollection: true } })).toBe(true)
  })
})
