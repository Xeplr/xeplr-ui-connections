// THE CONNECTIONS API — every call the Connections page makes to
// @xeplr/connections' router. No React.
//
//   const api = createConnectionsApi({ fetch: authFetch, base: '/api/connections' })
//
// `fetch(path, options)` resolves to the parsed JSON and throws an Error
// (with .status) for a refusal — @xeplr/ui-account's authFetch. Every call
// takes { signal } so a screen that closes stops what it asked for.

export function createConnectionsApi({ fetch: call, base = '/api/connections' } = {}) {
  if (typeof call !== 'function') throw new Error('createConnectionsApi: pass { fetch: authFetch } from @xeplr/ui-account')
  const root = String(base).replace(/\/+$/, '')
  const json = (method, path, body, signal) => call(root + path, { method, body: body === undefined ? undefined : JSON.stringify(body), signal })
  const id = (x) => '/' + encodeURIComponent(x)
  return {
    /** The types offered: [{ name, label, description, fields }]. */
    types: ({ signal } = {}) => json('GET', '/types', undefined, signal).then((r) => r.dataArray),
    /** Every connection, or those of a type ('google_sheets' or ['api', 'shopify']). Never a login. */
    list: (type, { signal } = {}) => json('GET', '/' + (type ? '?type=' + encodeURIComponent([].concat(type).join(',')) : ''), undefined, signal).then((r) => r.dataArray),
    /** One, for its edit form: { …, values, secretsSet }. */
    get: (connectionId, { signal } = {}) => json('GET', id(connectionId), undefined, signal),
    /** { label, connectionType, values } → the saved connection. */
    add: (body, { signal } = {}) => json('POST', '/', body, signal),
    /** { label, values } — an empty secret keeps the saved one. */
    save: (connectionId, body, { signal } = {}) => json('PATCH', id(connectionId), body, signal),
    remove: (connectionId, { signal } = {}) => json('DELETE', id(connectionId), undefined, signal),
    /** Try a saved one → { ok, message }. */
    test: (connectionId, { signal } = {}) => json('POST', id(connectionId) + '/test', undefined, signal),
    /** Try what was typed, before saving → { ok, message }. `id` on an edit: empty secrets are the saved ones. */
    tryNew: (body, { signal } = {}) => json('POST', '/test', body, signal)
  }
}
