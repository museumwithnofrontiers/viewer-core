import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// The exporters load `@museumwnf/viewer-core/legacy-addresses` without Vue
// installed (inventory-app scripts/exporters): nothing it imports, however
// deep, may import Vue or the router.
const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '../src')
const IMPORT = /(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]/g

function packagesImportedBy(entry) {
  const seen = new Set()
  const packages = new Set()
  const visit = (file) => {
    if (seen.has(file)) return
    seen.add(file)
    for (const [, spec] of readFileSync(file, 'utf-8').matchAll(IMPORT)) {
      if (spec.startsWith('.')) visit(resolve(dirname(file), spec))
      else packages.add(spec)
    }
  }
  visit(entry)
  return [...packages].sort()
}

describe('legacy-addresses', () => {
  it('imports no package but marked: no Vue, no router', () => {
    expect(packagesImportedBy(resolve(SRC, 'legacyAddresses.js'))).toEqual(['marked'])
  })
})
