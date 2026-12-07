// The model, no React: the form (with the server's own field engine) and the
// API client — against the REAL @xeplr/connections routes on a real Postgres,
// through dev/server.js. Skipped, out loud, when there is no Postgres.
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { blankForm, editForm, shownFields, formProblems, bodyOf, loginOf, isSecret, keptText, statusOf, createConnectionsApi } from '../src/model.js'

const require = createRequire(import.meta.url)
const DB = 'xeplr_ui_connections_test_' + process.pid
let dev, api, skip = null

async function devFetch(path, opts = {}) {
  const res = await fetch(dev.url + path, { ...opts, headers: { 'content-type': 'application/json' } })
  const body = await res.json().catch(() => null)
  if (!res.ok) { const err = new Error((body && body.message) || res.statusText); err.status = res.status; throw err }
  return body
}

before(async () => {
  try {
    const { startDev } = await import('../dev/server.js')
    dev = await startDev({ port: 0, database: DB, key: crypto.randomBytes(32).toString('hex') })
  } catch (err) { skip = 'no Postgres available (' + err.message + ')'; return }
  api = createConnectionsApi({ fetch: devFetch })
})

after(async () => {
  if (dev) await dev.close()
  if (!skip) {
    const admin = require('knex')({ client: 'pg', connection: { database: 'postgres' } })
    await admin.raw('DROP DATABASE IF EXISTS ??', [DB])
    await admin.destroy()
  }
})

test('createConnectionsApi needs the app\'s fetch', () => {
  assert.throws(() => createConnectionsApi({}), /pass \{ fetch: authFetch \}/)
})

test('a blank form, its fields as the choices say, and every problem at once', async (t) => {
  if (skip) return t.skip(skip)
  const types = await api.types()
  const shopify = types.find((x) => x.name === 'shopify')
  const form = blankForm(shopify)
  assert.deepEqual(form.values, { signIn: 'app' })
  assert.deepEqual(shownFields(shopify, form).map((f) => f.name), ['shop', 'signIn', 'clientId', 'clientSecret'])
  const token = { ...form, values: { signIn: 'token' } }
  assert.deepEqual(shownFields(shopify, token).map((f) => f.name), ['shop', 'signIn', 'accessToken'])
  assert.deepEqual(formProblems(shopify, token), { shop: 'Shop address is needed.', accessToken: 'Access token is needed.', label: 'Give it a name.' })
})

test('add, list, edit (no secret back), save keeping the secret, test, remove — through the real routes', async (t) => {
  if (skip) return t.skip(skip)
  const types = await api.types()
  const apiType = types.find((x) => x.name === 'api')
  const form = { ...blankForm(apiType), label: 'Bank', values: { ...blankForm(apiType).values, baseUrl: dev.url + '/nowhere', 'auth.type': 'bearer', 'auth.token': 'secret-1', 'auth.username': 'not shown, not sent' } }
  const body = bodyOf(apiType, form)
  assert.deepEqual(body, { label: 'Bank', connectionType: 'api', values: { baseUrl: dev.url + '/nowhere', 'auth.type': 'bearer', 'auth.token': 'secret-1' } })
  const added = await api.add(body)
  assert.equal(added.typeLabel, 'API')

  const listed = await api.list('api')
  assert.deepEqual(listed.map((c) => c.label), ['Bank'])
  assert.deepEqual(await api.list(['shopify', 'google_sheets']), [])

  const saved = await api.get(added.id)
  assert.deepEqual(saved.secretsSet, ['auth.token'])
  const edit = editForm(apiType, saved)
  assert.equal(edit.values['auth.token'], undefined)
  assert.deepEqual(formProblems(apiType, edit), {}, 'a saved secret may stay empty')
  const patch = bodyOf(apiType, { ...edit, label: 'Bank 2' })
  assert.equal(patch.connectionType, undefined, 'an edit does not send the type')
  assert.equal(patch.values['auth.token'], undefined, 'an empty saved secret is not sent — kept')
  assert.equal((await api.save(added.id, patch)).label, 'Bank 2')

  const tried = await api.test(added.id)
  assert.equal(tried.ok, true, tried.message)
  const unsaved = await api.tryNew({ connectionType: 'api', id: added.id, values: { baseUrl: dev.url + '/nowhere', 'auth.type': 'bearer' } })
  assert.equal(unsaved.ok, true, 'Try it on an edit uses the saved token')

  await api.remove(added.id)
  assert.deepEqual(await api.list(), [])
  await assert.rejects(api.get(added.id), (err) => err.status === 404)
})

test('loginOf builds the login as the server does — a host that saves the login itself', async (t) => {
  if (skip) return t.skip(skip)
  const sheets = (await api.types()).find((x) => x.name === 'google_sheets')
  const out = loginOf(sheets, { ...blankForm(sheets), values: { key: '{"type":"service_account"}', testSheet: 'https://docs.google.com/spreadsheets/d/x' } })
  assert.deepEqual(out, { login: { key: '{"type":"service_account"}', testSheet: 'https://docs.google.com/spreadsheets/d/x' }, columns: {} })
  assert.throws(() => loginOf(sheets, blankForm(sheets)), /Key file is needed/)
})

test('words for a field and a status', () => {
  assert.equal(isSecret({ kind: 'secret' }), true)
  assert.equal(isSecret({ kind: 'file' }), true)
  assert.equal(isSecret({ kind: 'text' }), false)
  assert.match(keptText({ kind: 'file' }), /Choose another to replace it/)
  assert.match(keptText({ kind: 'secret' }), /Leave empty to keep it/)
  assert.deepEqual(statusOf({ status: 'ok' }), { text: 'Works', tone: 'good' })
  assert.deepEqual(statusOf({ status: 'failed' }), { text: 'Did not work', tone: 'bad' })
  assert.deepEqual(statusOf({}), { text: 'Not tried', tone: 'quiet' })
})
