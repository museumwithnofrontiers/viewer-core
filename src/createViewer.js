import { createApp } from 'vue'
import AppRoot from './AppRoot.vue'
import { useDataPackage } from './composables/useDataPackage.js'
import { bindDisplayLanguage } from './displayLanguage.js'
import { createI18n } from './i18n/index.js'
import { connectLanguageToRouter, resolveInitialLanguage } from './i18n/language.js'
import { VIEWER_CONFIG } from './injectionKeys.js'
import { createViewerRouter } from './router/index.js'
import { setSiteConfig } from './siteConfig.js'
import { openLegacyAddress } from './legacySites.js'
import './styles/base.css'

export function createViewer(config = {}) {
  const { languages: datasetLanguages } = useDataPackage()
  const languages = config.languages ?? datasetLanguages
  const messages = config.messages ?? {}
  const resolved = { ...config, languages }

  // An old link to the legacy site this one replaces opens the page it
  // names (`site.legacyHost`; nothing without it).
  openLegacyAddress(config.site)
  const router = createViewerRouter(config)
  const i18n = createI18n({ messages, locale: resolveInitialLanguage(languages) })

  const app = createApp(AppRoot)
  setSiteConfig(resolved)
  app.provide(VIEWER_CONFIG, resolved)
  app.use(router)
  app.use(i18n)

  connectLanguageToRouter({ locale: i18n.locale, offered: languages, router })
  bindDisplayLanguage(i18n.locale)

  // Links are drawn as the site and its package write them: no legacy
  // address is rewritten at runtime (V5 = A, pass 8). `watchNewSiteLinks`
  // stays exported for a site that calls it itself.

  return app
}
