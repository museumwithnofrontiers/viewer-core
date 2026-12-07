// Text compared the way the legacy MySQL tables compared it (utf8_general_ci),
// for the searches that read like legacy's (glossary spellings and the like).

// A Latin letter without its accents; any other character as it is, since
// the collation weighed the marks of other scripts (an Arabic vowel sign, a
// hamza) as characters of their own.
const latinBase = new Map()
function baseOf(char) {
  let base = latinBase.get(char)
  if (base === undefined) {
    const bare = char.normalize('NFD').replace(/\p{M}/gu, '')
    base = bare && bare.codePointAt(0) < 0x250 ? bare : char
    latinBase.set(char, base)
  }
  return base
}

/**
 * Text as MySQL's `utf8_general_ci` compared it: no case, no accents on a
 * Latin letter, and Turkish dotless ı as i.
 */
export function collate(value) {
  const text = String(value ?? '').normalize('NFC')
  if (/^[\x00-\x7f]*$/.test(text)) return text.toLowerCase()
  let out = ''
  for (const char of text) out += baseOf(char)
  return out.toLowerCase().replace(/ı/g, 'i')
}
