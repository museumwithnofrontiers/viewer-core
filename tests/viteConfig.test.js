import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { defineViewerConfig } from '../src/testing/index.js'
import { notFoundPagePlugin } from '../src/testing/viteConfig.js'
import fs from 'node:fs'
import path from 'node:path'

describe('defineViewerConfig', () => {
  it('returns a vite config object with required properties', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(config).toHaveProperty('plugins')
    expect(config).toHaveProperty('resolve')
    expect(config).toHaveProperty('optimizeDeps')
    expect(config).toHaveProperty('test')
  })

  it('sets the @inventory-data alias to the data package', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(config.resolve.alias).toBeDefined()
    expect(config.resolve.alias['@inventory-data']).toBeDefined()
  })

  it('excludes the viewer packages from optimization', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(config.optimizeDeps.exclude).toContain('@museumwnf/viewer-core')
    expect(config.optimizeDeps.exclude).toContain('@museumwnf/viewer-core/i18n')
    expect(config.optimizeDeps.exclude).toContain('@museumwnf/viewer-layout')
  })

  it('does not list the retired @metanull/* spellings, now that every site imports @museumwnf/*', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(config.optimizeDeps.exclude.some((name) => name.startsWith('@metanull/'))).toBe(false)
  })

  it('includes vue and vue-router in optimization', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(config.optimizeDeps.include).toContain('vue')
    expect(config.optimizeDeps.include).toContain('vue-router')
  })

  it('sets the test environment to jsdom with 60s timeout', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(config.test.environment).toBe('jsdom')
    expect(config.test.testTimeout).toBe(60000)
  })

  it('inlines the core viewer packages and layout for testing', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(config.test.server.deps.inline).toContain('@museumwnf/viewer-core')
    expect(config.test.server.deps.inline).toContain('@museumwnf/viewer-layout')
  })

  it('does not inline the retired @metanull/* spellings, now that every site imports @museumwnf/*', () => {
    const config = defineViewerConfig({ dataPackage: '@museumwnf/test-data' })

    expect(
      config.test.server.deps.inline.some((name) => name.startsWith('@metanull/')),
    ).toBe(false)
  })

  it('includes extra packages in the inline list', () => {
    const config = defineViewerConfig({
      dataPackage: '@museumwnf/test-data',
      inline: ['extra-package-1', 'extra-package-2'],
    })

    expect(config.test.server.deps.inline).toContain('extra-package-1')
    expect(config.test.server.deps.inline).toContain('extra-package-2')
  })

  it('accepts plugins as a parameter', () => {
    const mockPlugin = { name: 'mock' }
    const config = defineViewerConfig({
      dataPackage: '@museumwnf/test-data',
      plugins: [mockPlugin],
    })

    expect(config.plugins).toContain(mockPlugin)
  })

  describe('data package alias resolution', () => {
    it('resolves the data package alias from a custom root parameter', () => {
      // Create a temp directory with node_modules/@scope/name/
      const tmpDir = fs.mkdtempSync(path.join(__dirname, 'tmp-'))
      fs.mkdirSync(path.join(tmpDir, 'node_modules', '@museumwnf', 'test-pkg'), {
        recursive: true,
      })

      const config = defineViewerConfig({
        dataPackage: '@museumwnf/test-pkg',
        root: tmpDir,
      })

      const expectedPath = path.join(tmpDir, 'node_modules', '@museumwnf', 'test-pkg')
      expect(config.resolve.alias['@inventory-data']).toBe(expectedPath)

      // Cleanup
      fs.rmSync(tmpDir, { recursive: true })
    })

    it('resolves the data package alias from process.cwd() by default', () => {
      // Create a temp directory as the working directory
      const originalCwd = process.cwd()
      const tmpDir = fs.mkdtempSync(path.join(__dirname, 'tmp-'))
      fs.mkdirSync(path.join(tmpDir, 'node_modules', '@museumwnf', 'test-pkg'), {
        recursive: true,
      })

      try {
        process.chdir(tmpDir)

        const config = defineViewerConfig({
          dataPackage: '@museumwnf/test-pkg',
        })

        const expectedPath = path.join(tmpDir, 'node_modules', '@museumwnf', 'test-pkg')
        expect(config.resolve.alias['@inventory-data']).toBe(expectedPath)
      } finally {
        process.chdir(originalCwd)
        fs.rmSync(tmpDir, { recursive: true })
      }
    })
  })

  describe('a data folder of the site (dataDir)', () => {
    it('points the alias at the folder, resolved against root', () => {
      const root = path.resolve('/site')
      const config = defineViewerConfig({ dataDir: 'data', root })

      expect(config.resolve.alias['@inventory-data']).toBe(path.join(root, 'data'))
    })

    it('resolves against process.cwd() by default', () => {
      const config = defineViewerConfig({ dataDir: 'data' })

      expect(config.resolve.alias['@inventory-data']).toBe(path.resolve(process.cwd(), 'data'))
    })

    it('keeps an absolute folder as it is', () => {
      const folder = path.resolve('/elsewhere/data')
      const config = defineViewerConfig({ dataDir: folder, root: path.resolve('/site') })

      expect(config.resolve.alias['@inventory-data']).toBe(folder)
    })

    it('returns the rest of the shared config unchanged', () => {
      const fromFolder = defineViewerConfig({ dataDir: 'data', plugins: ['vue'] })
      const fromPackage = defineViewerConfig({ dataPackage: '@museumwnf/test-data', plugins: ['vue'] })

      expect(fromFolder.plugins).toEqual(fromPackage.plugins)
      expect(fromFolder.optimizeDeps).toEqual(fromPackage.optimizeDeps)
      expect(fromFolder.test).toEqual(fromPackage.test)
    })
  })

  describe('the data source', () => {
    const message = /exactly one of `dataPackage`.*or `dataDir`/

    it('is required', () => {
      expect(() => defineViewerConfig()).toThrow(TypeError)
      expect(() => defineViewerConfig({})).toThrow(message)
      expect(() => defineViewerConfig({ dataPackage: '', dataDir: '  ' })).toThrow(message)
    })

    it('is either a package or a folder, never both', () => {
      expect(() => defineViewerConfig({ dataPackage: '@museumwnf/test-data', dataDir: 'data' })).toThrow(message)
    })
  })
})

describe('the 404 page', () => {
  it('is added only when asked for', () => {
    const plain = defineViewerConfig({ dataPackage: '@museumwnf/test-data', plugins: ['vue'] })
    expect(plain.plugins).toEqual(['vue'])
    const withPage = defineViewerConfig({ dataPackage: '@museumwnf/test-data', plugins: ['vue'], notFoundPage: true })
    expect(withPage.plugins.map((p) => p.name ?? p)).toEqual(['vue', 'viewer-not-found-page'])
  })

  it("copies the build's index.html to 404.html", () => {
    const emitted = []
    const plugin = notFoundPagePlugin()
    plugin.generateBundle.call({ emitFile: (file) => emitted.push(file) }, {}, { 'index.html': { type: 'asset', source: '<html></html>' } })
    expect(emitted).toEqual([{ type: 'asset', fileName: '404.html', source: '<html></html>' }])
    plugin.generateBundle.call({ emitFile: (file) => emitted.push(file) }, {}, {})
    expect(emitted).toHaveLength(1)
  })
})
