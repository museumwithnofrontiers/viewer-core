/**
 * Legacy MWNF's own codes where they differ from ISO 639-1: Swedish, Chinese
 * and Slovenian. The sites offer the ISO code; an old address (`?lang=se`) or
 * a choice remembered before the switch still selects the language. Its own
 * module, with no Vue behind it, so `legacyAddresses.js` (which an exporter
 * imports in plain Node) shares the one table with `negotiateLanguage`.
 */
export const LEGACY_LANGUAGE_CODES = Object.freeze({ se: 'sv', ch: 'zh', si: 'sl' })
