// ADR 009: every address of every site comes from one builder
// (`siteAddress`, `siblingSiteUrl`, `globalSearchUrl`, `myCollectionAddUrl`,
// or a route through the router). This finds the ones written by hand in a
// site's source: a `#/` route glued to a base (`${parent}/#/item/…`), or a
// literal `'#/…'` address. A comment may show one.

const GLUED = /\$\{[^}]*\}\/?#\//
const LITERAL = /['"`]#\/[a-z$:]/i
const COMMENT = /^\s*(\/\/|\*|\/\*|<!--)/

/**
 * The hand-built addresses in `sources` (`{ path: text }`, e.g. from
 * `import.meta.glob('../src/**', { query: '?raw', import: 'default', eager: true })`):
 * `[{ path, line, text }]`, empty when there are none.
 */
export function findHandBuiltAddresses(sources) {
  const found = []
  for (const [path, text] of Object.entries(sources ?? {})) {
    String(text ?? '').split('\n').forEach((line, index) => {
      if (COMMENT.test(line)) return
      if (GLUED.test(line) || LITERAL.test(line)) found.push({ path, line: index + 1, text: line.trim() })
    })
  }
  return found
}
