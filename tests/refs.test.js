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
  it('is the slug and the short id: the last 8 hexadecimal characters of the UUID', () => {
    expect(shortId(ATAIFOR_3)).toBe('9b4f89d0')
    expect(recordRef(ATAIFOR_3, '*Ataifor* (bowl).')).toBe('ataifor-bowl-9b4f89d0')
    expect(recordRef(ATAIFOR_3, '')).toBe('9b4f89d0')
  })

  // A record created in the inventory's panel has a UUIDv7: its first
  // characters are its creation time, the same for every record created in
  // that minute (comics-library's 1,081 items share their first 8). The last
  // ones are random.
  it('tells apart two records created in the same minute', () => {
    const first = '01a2320a-4f84-7dbe-b1e7-eda4fa910b13'
    const second = '01a2320a-4f86-7502-b489-6ca34d6cc7a9'
    expect(shortId(first)).toBe('fa910b13')
    expect(shortId(second)).not.toBe(shortId(first))
    expect(sharedShortIds([{ id: first }, { id: second }])).toEqual([])
  })

  it('gives the two "*Ataifor* (bowl)." items of islamicart different addresses', () => {
    expect(recordRef(ATAIFOR_3, '*Ataifor* (bowl).')).not.toBe(recordRef(ATAIFOR_2, '*Ataifor* (bowl).'))
  })

  it('reads the short id, or the full UUID, with or without a slug', () => {
    expect(parseRef('ataifor-bowl-9b4f89d0')).toEqual({ uuid: null, short: '9b4f89d0', slug: 'ataifor-bowl' })
    expect(parseRef('9b4f89d0')).toEqual({ uuid: null, short: '9b4f89d0', slug: '' })
    expect(parseRef(ATAIFOR_3)).toEqual({ uuid: ATAIFOR_3, short: '9b4f89d0', slug: '' })
    expect(parseRef(`ataifor-bowl-${ATAIFOR_3}`).uuid).toBe(ATAIFOR_3)
    expect(parseRef('ataifor-bowl')).toBeNull()
  })

  it('finds a record by its short id only, whatever the slug says', () => {
    const records = [{ id: ATAIFOR_3 }, { id: ATAIFOR_2 }]
    expect(findByRef(records, 'ataifor-bowl-9b4f89d0').id).toBe(ATAIFOR_3)
    expect(findByRef(records, 'something-else-9b4f89d0').id).toBe(ATAIFOR_3)
    expect(findByRef(records, '2c3eac51').id).toBe(ATAIFOR_2)
    expect(findByRef(records, ATAIFOR_2).id).toBe(ATAIFOR_2)
    expect(findByRef(records, 'ffffffff')).toBeNull()
  })

  it('lets the slug choose between two records that share a short id, and finds nothing failing that', () => {
    const records = [
      { id: '5b0d2f8e-1c2a-5f3e-9a1b-2c3d4e5f6a7b', name: 'Stove' },
      { id: '5b0d2f8e-9999-5f3e-9a1b-2c3d4e5f6a7b', name: 'Tiled stove' },
    ]
    const slugOf = (record) => slugify(record.name)
    expect(findByRef(records, 'tiled-stove-4e5f6a7b', { slugOf }).name).toBe('Tiled stove')
    expect(findByRef(records, '4e5f6a7b', { slugOf })).toBeNull()
    expect(sharedShortIds(records).map(([short]) => short)).toEqual(['4e5f6a7b'])
    expect(indexByShortId(records).get('4e5f6a7b')).toHaveLength(2)
  })
})
