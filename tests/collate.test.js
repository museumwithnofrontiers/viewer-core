import { describe, expect, it } from 'vitest'
import { collate } from '../src/index.js'

describe('collate', () => {
  it('compares as utf8_general_ci did: no case, no accents on a Latin letter, dotless ı as i', () => {
    expect(collate('Céramique')).toBe('ceramique')
    expect(collate('kazandıran')).toContain('iran')
    expect(collate('İznik')).toBe('iznik')
  })

  it('keeps the marks of other scripts, which the collation weighed', () => {
    expect(collate('ذَهَب')).not.toBe(collate('ذهب'))
    expect(collate('أحمد')).not.toBe(collate('احمد'))
  })
})
