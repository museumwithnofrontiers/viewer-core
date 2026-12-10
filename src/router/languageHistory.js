// The language in the path (ADR 009, D): every address is
// `#/<two-letter code>/<route>`, and the route table never sees the code.
// This history wraps the router's own: it removes the code from every
// address it reads and adds it to every address it writes, `href`s
// included. So routes, links and `legacyRoutes` are declared without it, and
// a legacy shape can never be caught by a language parameter.

const PREFIX = /^\/([a-z]{2})(?=[/?#]|$)/i

/**
 * An address split into its language segment and the route under it:
 * `/fr/item/x?page=2` → `{ language: 'fr', path: '/item/x?page=2' }`;
 * `{ language: null, path }` when the first segment is not two letters.
 */
export function splitLanguage(location) {
  const text = String(location ?? '') || '/'
  const match = PREFIX.exec(text)
  if (!match) return { language: null, path: text.startsWith('/') ? text : `/${text}` }
  const rest = text.slice(match[0].length)
  return { language: match[1].toLowerCase(), path: rest.startsWith('/') ? rest : `/${rest}` }
}

/** `/<language>` in front of a route; the route alone without a language. */
export function withLanguage(language, path) {
  const route = String(path ?? '') || '/'
  return language ? `/${language}${route.startsWith('/') ? route : `/${route}`}` : route
}

/**
 * Wraps a vue-router history so the language sits in the path. `language`
 * is the code written into every address (set by `connectLanguageToRouter`,
 * null until then: an address then keeps what it has); `requested` is the
 * code the current address carries, whether the site offers it or not.
 * `rewrite()` writes the current address again with `language`, without a
 * history entry and without a navigation.
 */
export function createLanguageHistory(inner) {
  let language = null
  const add = (path) => withLanguage(language ?? splitLanguage(inner.location).language, path)

  const history = {
    get base() {
      return inner.base
    },
    get location() {
      return splitLanguage(inner.location).path
    },
    get state() {
      return inner.state
    },
    /** The code the current address carries, or null. */
    get requested() {
      return splitLanguage(inner.location).language
    },
    /** The code written into every address. */
    get language() {
      return language
    },
    set language(code) {
      language = code ? String(code).toLowerCase() : null
    },
    push(to, data) {
      return inner.push(add(to), data)
    },
    replace(to, data) {
      return inner.replace(add(to), data)
    },
    go(delta, triggerListeners) {
      return inner.go(delta, triggerListeners)
    },
    createHref(location) {
      return inner.createHref(add(location))
    },
    listen(callback) {
      return inner.listen((to, from, info) => {
        // Back, forward or an edited address: the language is the address's.
        const { language: code, path } = splitLanguage(to)
        if (code) language = code
        callback(path, splitLanguage(from).path, info)
      })
    },
    destroy() {
      return inner.destroy()
    },
    /** Writes the current address again with `language`, when it carries another. */
    rewrite() {
      const { language: current, path } = splitLanguage(inner.location)
      if (language && current !== language) inner.replace(withLanguage(language, path), inner.state)
    },
    /** The history this one wraps. */
    inner,
  }
  return history
}

/**
 * The first segment of a route path, when it could be taken for a language
 * code: two letters, or a parameter. The router refuses such a route.
 */
export function languageClash(path) {
  const first = String(path ?? '').replace(/^\//, '').split('/')[0]
  if (!first || first.startsWith(':pathMatch')) return null
  if (/^[a-z]{2}$/i.test(first) || first.startsWith(':')) return first
  return null
}
