import { describe, expect, it } from 'vitest'
import { findByRef, indexByShortId, parseRef, recordRef, sharedShortIds, shortId, slugify } from '../src/router/refs.js'

// ADR 009 (B): readable record references, on names the packages ship.
const ATAIFOR_3 = '9fd48483-773e-56ef-a4ac-80ac9b4f89d0'
const ATAIFOR_2 = 'a80ae3b6-0e85-5e1b-93e6-f4552c3eac51'

describe('slugify', () => {
  it('removes markdown and punctuation, in lower case', () => {
    expect(slugify('*Ataifor* (bowl).')).toBe('ataifor-bowl')
  })

  it('folds Latin letters to ASCII', () => {
    expect(slugify('*Ataifor* (écuelle).')).toBe('ataifor-ecuelle')
    expect(slugify('Großer Kachelofen, Ølstue & Œuvre')).toBe('grosser-kachelofen-olstue-oeuvre')
  })

  it('keeps another script, without its vowel signs', () => {
    expect(slugify('الطيفور (صحنٌ مقعر).')).toBe('الطيفور-صحن-مقعر')
  })

  it('gives the same slug to names that differ only in punctuation', () => {
    expect(slugify('Bowl, with birds')).toBe(slugify('Bowl with birds.'))
  })

  it('cuts a long name at a word, at most 60 characters', () => {
    const slug = slugify('Fragment of a lustre-painted bowl with a seated figure holding a cup and a flower')
    expect(slug.length).toBeLessThanOrEqual(60)
    expect(slug).toBe('fragment-of-a-lustre-painted-bowl-with-a-seated-figure')
  })

  it('gives nothing for a name that gives nothing', () => {
    expect(slugify('')).toBe('')
    expect(slugify(null)).toBe('')
    expect(slugify('…?!')).toBe('')
  })
})

describe('references', () => {
  it('is the slug and the short id: the first 8 hexadecimal characters of the UUID', () => {
    expect(shortId(ATAIFOR_3)).toBe('9fd48483')
    expect(recordRef(ATAIFOR_3, '*Ataifor* (bowl).')).toBe('ataifor-bowl-9fd48483')
    expect(recordRef(ATAIFOR_3, '')).toBe('9fd48483')
  })

  it('gives the two "*Ataifor* (bowl)." items of islamicart different addresses', () => {
    expect(recordRef(ATAIFOR_3, '*Ataifor* (bowl).')).not.toBe(recordRef(ATAIFOR_2, '*Ataifor* (bowl).'))
  })

  it('reads the short id, or the full UUID, with or without a slug', () => {
    expect(parseRef('ataifor-bowl-9fd48483')).toEqual({ uuid: null, short: '9fd48483', slug: 'ataifor-bowl' })
    expect(parseRef('9fd48483')).toEqual({ uuid: null, short: '9fd48483', slug: '' })
    expect(parseRef(ATAIFOR_3)).toEqual({ uuid: ATAIFOR_3, short: '9fd48483', slug: '' })
    expect(parseRef(`ataifor-bowl-${ATAIFOR_3}`).uuid).toBe(ATAIFOR_3)
    expect(parseRef('ataifor-bowl')).toBeNull()
  })

  it('finds a record by its short id only, whatever the slug says', () => {
    const records = [{ id: ATAIFOR_3 }, { id: ATAIFOR_2 }]
    expect(findByRef(records, 'ataifor-bowl-9fd48483').id).toBe(ATAIFOR_3)
    expect(findByRef(records, 'something-else-9fd48483').id).toBe(ATAIFOR_3)
    expect(findByRef(records, 'a80ae3b6').id).toBe(ATAIFOR_2)
    expect(findByRef(records, ATAIFOR_2).id).toBe(ATAIFOR_2)
    expect(findByRef(records, 'ffffffff')).toBeNull()
  })

  it('lets the slug choose between two records that share a short id, and finds nothing failing that', () => {
    const records = [
      { id: '5b0d2f8e-1c2a-5f3e-9a1b-2c3d4e5f6a7b', name: 'Stove' },
      { id: '5b0d2f8e-9999-5f3e-9a1b-2c3d4e5f6a7b', name: 'Tiled stove' },
    ]
    const slugOf = (record) => slugify(record.name)
    expect(findByRef(records, 'tiled-stove-5b0d2f8e', { slugOf }).name).toBe('Tiled stove')
    expect(findByRef(records, '5b0d2f8e', { slugOf })).toBeNull()
    expect(sharedShortIds(records).map(([short]) => short)).toEqual(['5b0d2f8e'])
    expect(indexByShortId(records).get('5b0d2f8e')).toHaveLength(2)
  })
})
