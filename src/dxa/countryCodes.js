import { computed } from 'vue'
import { useSiteConfig } from '../siteConfig.js'

// The DXA legacy country code, the one a gallery's or an exhibition's URLs
// carry (`?country=eg`, the facet values, the timeline's own links), and the
// inventory id the records are keyed by (`egy`). Both families read it for
// their collection and their timeline through this one table
// (inventory-app#2056); each of the four once defined its own.
//
// Names and legacy codes both come from countries.json. The exporter scopes
// that file to "member item countries ∪ their holders' countries ∪ the
// global timeline's countries", so it covers every timeline country — the
// `Intl.DisplayNames` fallback below is therefore dead code for them, and is
// kept only so a regressed package degrades to a rendered ISO code rather
// than a raw id. The `code` countries.json ships is the country's
// `backward_compatibility`, which is exactly the code legacy's own URLs
// used, including the ones that are not ISO 3166-1 alpha-2 (`uk`, `pa`,
// `qt`, `rm`, `sb`, `ua`, …). Those are the reason the fallback must stay
// unreachable rather than merely rare: read as ISO, `ua` is Ukraine and `sb`
// is the Solomon Islands, where legacy means the UAE and Serbia. Only
// countries.json can name them correctly.

// Every gallery and exhibition package ships `iso_code` on each country: its
// ISO 3166-1 alpha-2 code, derived by the exporter from the inventory's ISO-3
// id. The URL carries it, lowercased (`countryUrlCode`). The legacy `code`
// (the country's `backward_compatibility`) is no longer read (W1r, pass 8):
// an old link with a legacy code that is not the ISO one (`uk`, `ua` for the
// UAE…) resolves through the site's own fixed list,
// `legacyPaths.countries` (`{ <legacy code>: <country id> }`), as the old tag
// values do.

/** The code a country stands for in a URL: its ISO code, lowercased; null without one. */
export function countryUrlCode(country) {
  if (!country?.iso_code) return null
  return String(country.iso_code).toLowerCase()
}

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' })
  } catch {
    return null
  }
})()

/**
 * The legacy country code both ways, over a family data layer's
 * `countries`, `countryById`, `timelines` and `labelOf`.
 *
 * - `countryIdForCode(code)`: the inventory id for a legacy code; idempotent
 *   on an id (the composed views' own country controls write ids), `null`
 *   for none, `'all'` or an unknown code.
 * - `countryLabel(countryId)`: a country's name, for one countries.json
 *   lacks too (read off its timeline row).
 */
export function useLegacyCountryCodes({ countries, countryById, timelines, labelOf }) {
  const countryIdSet = computed(() => new Set((countries.value ?? []).map((c) => c.id)))

  // A lookup, not a parse: the timeline's own `country_id`, through
  // countries.json, which lists every timeline country (dxa-exhibition pass 8,
  // V12/W1r: the timeline's legacy key is no longer read). A timeline with no
  // country (an exhibition's own) has no code.
  function legacyCodeOf(timeline) {
    return countryUrlCode(countryById.value.get(timeline.country_id)) || timeline.country_id
  }

  function nameFor(timeline) {
    if (countryIdSet.value.has(timeline.country_id)) return labelOf('countries', timeline.country_id)
    const legacy = legacyCodeOf(timeline)
    const iso = String(legacy).toUpperCase()
    try {
      return regionNames?.of(iso) ?? iso
    } catch {
      return iso
    }
  }

  function countryLabel(countryId) {
    if (countryIdSet.value.has(countryId)) return labelOf('countries', countryId)
    const timeline = (timelines.value ?? []).find((t) => t.country_id === countryId)
    return timeline ? nameFor(timeline) : countryId
  }

  // A country served by both chronologies has two timeline rows carrying the
  // same code and the same `country_id`, so either row answers.
  function countryIdForCode(code) {
    if (!code || code === 'all') return null
    // Already an id: pass it through unchanged, before the legacy-code
    // lookups below get a chance to find nothing and match every record.
    if (countryIdSet.value.has(code)) return code
    const timeline = (timelines.value ?? []).find((t) => legacyCodeOf(t) === code)
    if (timeline) return timeline.country_id
    // A country with no chronology: countries.json's ISO code.
    const list = countries.value ?? []
    const byIso = list.find((c) => countryUrlCode(c) === code)?.id
    if (byIso) return byIso
    // An old link's legacy code, from the site's own fixed list (read lazily:
    // the config is set after this module loads).
    const fixed = useSiteConfig().legacyPaths?.countries?.[code]
    return fixed && countryIdSet.value.has(fixed) ? fixed : null
  }

  return { countryIdForCode, countryLabel }
}
