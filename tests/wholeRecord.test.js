import { describe, expect, it } from 'vitest'
import { inLanguage, pickInLanguage, useDataPackage } from '../src/index.js'
import { inLanguage as inLanguageI18n } from '../src/i18n/index.js'

describe('inLanguage / pickInLanguage', () => {
  const titles = { en: 'Title', fr: 'Titre', ar: '' }

  it('reads the language asked for when the map has it', () => {
    expect(pickInLanguage(titles, 'fr')).toEqual({ value: 'Titre', language: 'fr' })
  })

  it('falls back whole to the fallback language, an empty value counting as absent', () => {
    expect(pickInLanguage(titles, 'ar')).toEqual({ value: 'Title', language: 'en' })
    expect(pickInLanguage(titles, 'de', 'fr')).toEqual({ value: 'Titre', language: 'fr' })
  })

  it('takes the first language the map has when neither is there', () => {
    expect(pickInLanguage({ ar: '', it: 'Titolo', es: 'Título' }, 'de')).toEqual({ value: 'Titolo', language: 'it' })
  })

  it('gives nothing for an empty or missing map', () => {
    expect(pickInLanguage({}, 'en')).toEqual({ value: undefined, language: null })
    expect(pickInLanguage(null, 'en')).toEqual({ value: undefined, language: null })
    expect(inLanguage(undefined, 'en')).toBeUndefined()
  })

  it('keeps non-string values whole', () => {
    const lists = { en: ['a', 'b'], fr: ['c'] }
    expect(inLanguage(lists, 'fr')).toEqual(['c'])
    expect(inLanguage(lists, 'de')).toEqual(['a', 'b'])
  })

  it('is offered by the text runtime entry point too', () => {
    expect(inLanguageI18n).toBe(inLanguage)
  })
})

describe('useDataPackage().trRecord', () => {
  it('reads the whole row in the language asked for, and says so', async () => {
    const { loadTranslations, trRecord } = useDataPackage()
    await loadTranslations('objects', 'en')
    await loadTranslations('objects', 'fr')
    // o1 has a French row without author or location: they are not borrowed from English.
    expect(trRecord('objects', 'o1', 'fr')).toEqual({
      fields: { name: 'Bol glaçuré', description: 'Un bol en écriture coufique.', type: 'Céramique' },
      language: 'fr',
    })
  })

  it('falls back to the whole English row, then to nothing', async () => {
    const { loadTranslations, trRecord } = useDataPackage()
    await loadTranslations('objects', 'en')
    await loadTranslations('objects', 'fr')
    expect(trRecord('objects', 'o2', 'fr')).toEqual({
      fields: { name: 'Mosque lamp', description: 'A glass lamp with an inscription.', type: 'Glass', location: 'Damascus' },
      language: 'en',
    })
    expect(trRecord('objects', 'nope', 'fr')).toEqual({ fields: {}, language: null })
  })
})
