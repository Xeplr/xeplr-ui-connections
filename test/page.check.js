// The Connections page in a real browser, over the REAL routes and a real
// Postgres (dev/server.js). Google's token and Sheets addresses are a local
// stand-in; the sign-in is a real JWT signed by a real key.
//
//   npm run test:browser          (screenshots: SHOTS=<folder> npm run test:browser)
//
// Not part of `npm test`: it needs a browser. Holds the page to what a person
// does: Add asks WHAT first, Google Sheets asks only for its key file, Try it
// says who to share with, the list says what each is, what is open survives a
// reload, secrets never come back, Remove asks first, nothing logs an error.
import { chromium } from 'playwright'
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import express from 'express'
import { startDev } from '../dev/server.js'

const require = createRequire(import.meta.url)
const DB = 'xeplr_ui_connections_check_' + process.pid
const results = []
const check = (name, cond, detail) => { results.push([name, cond]); console.log((cond ? '  ok   ' : '  FAIL ') + name + (!cond && detail ? ' — ' + detail : '')) }
const shots = process.env.SHOTS

// Google, as far as a key and a sheet go.
const pair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })
const issued = new Set()
const g = express()
g.use(express.urlencoded({ extended: false }))
g.post('/token', (req, res) => {
  const [h, c, s] = String(req.body.assertion || '').split('.')
  if (!s || !crypto.verify('RSA-SHA256', Buffer.from(h + '.' + c), pair.publicKey, Buffer.from(s, 'base64url'))) return res.status(400).json({ error: 'invalid_grant' })
  const token = 'ya29.' + crypto.randomBytes(6).toString('hex'); issued.add(token)
  res.json({ access_token: token, expires_in: 3600 })
})
g.get('/v4/spreadsheets/:id', (req, res) => {
  if (!issued.has(String(req.headers.authorization || '').replace(/^Bearer /, ''))) return res.status(401).end()
  if (req.params.id === 'SharedSheet1234567890abc') return res.json({ properties: { title: 'Sales 2026' } })
  res.status(req.params.id === 'PrivateSheet1234567890abc' ? 403 : 404).json({})
})
const google = await new Promise((r) => { const s = g.listen(0, '127.0.0.1', () => r(s)) })
const gBase = 'http://127.0.0.1:' + google.address().port
const keyFile = { type: 'service_account', project_id: 'acme-data', client_email: 'reader@acme-data.iam.gserviceaccount.com',
  private_key: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: gBase + '/token' }

const dev = await startDev({ port: 0, database: DB, key: crypto.randomBytes(32).toString('hex'),
  before: (connections) => { connections.types.get('google_sheets').endpoint.baseUrl = gBase + '/v4' } })
const browser = await chromium.launch()

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error' && !/the server responded with a status of 4\d\d/.test(m.text())) errors.push(m.text()) })
  await page.goto(dev.url, { waitUntil: 'networkidle' })

  console.log('\nadding a Google Sheets connection')
  check('an empty page says what to add', await page.getByText('No connections yet.').isVisible())
  await page.getByRole('button', { name: '+ Add a connection' }).click()
  await page.getByRole('dialog', { name: 'What do you want to connect?' }).waitFor({ timeout: 5000 }).catch(() => {})
  check('Add asks what to connect first', await page.getByRole('dialog', { name: 'What do you want to connect?' }).isVisible())
  check('...and the URL says so', new URL(page.url()).searchParams.get('connection') === 'new')
  const cards = await page.locator('[data-xeplr-type]').allTextContents()
  check('Google Sheets is offered by name, beside Shopify, a database, an API', ['Google Sheets', 'Shopify', 'Database', 'API'].every((n) => cards.some((x) => x.startsWith(n))), cards.join(' | '))
  if (shots) await page.screenshot({ path: shots + '/1-pick.png' })
  await page.locator('[data-xeplr-type="google_sheets"]').click()
  const form = page.locator('#xeplr-connections-form')
  await page.getByRole('heading', { name: 'Add Google Sheets' }).waitFor({ timeout: 5000 }).catch(() => {})
  check('the form is the Google Sheets one', await page.getByRole('heading', { name: 'Add Google Sheets' }).isVisible())
  check('...asks for the key file, in Google\'s words', await form.getByText('Keys → Add key → JSON').isVisible())
  check('...and nothing about addresses or sign-in kinds', (await form.getByText('Address').count()) === 0 && (await form.getByText('Sign in with').count()) === 0)
  check('the URL names the type', new URL(page.url()).searchParams.get('connection') === 'new:google_sheets')

  await page.getByRole('button', { name: 'Add', exact: true }).click()
  check('Add with nothing says what is missing, by each box', await form.getByText('Give it a name.').isVisible() && await form.getByText('Key file is needed.').isVisible())
  await page.getByLabel('Name').fill('Sales sheets')
  await page.locator('input[type="file"]').setInputFiles({ name: 'acme-data-1234.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(keyFile)) })
  await form.locator('input[type="file"][data-xeplr-chosen="acme-data-1234.json"]').waitFor({ timeout: 5000 }).catch(() => {})
  check('the chosen file is read (its name kept beside it)', (await form.locator('input[type="file"]').getAttribute('data-xeplr-chosen')) === 'acme-data-1234.json')
  await page.getByLabel('A sheet to try').fill('https://docs.google.com/spreadsheets/d/PrivateSheet1234567890abc/edit')
  await page.getByRole('button', { name: 'Try it' }).click()
  await page.locator('#xeplr-connections-tried').waitFor()
  check('Try it on a sheet not shared says who to share it with', /add reader@acme-data\.iam\.gserviceaccount\.com as Viewer/.test(await page.locator('#xeplr-connections-tried').textContent()))
  await page.getByLabel('A sheet to try').fill('https://docs.google.com/spreadsheets/d/SharedSheet1234567890abc/edit')
  check('changing a box clears the old answer', (await page.locator('#xeplr-connections-tried').count()) === 0)
  await page.getByRole('button', { name: 'Try it' }).click()
  await page.locator('#xeplr-connections-tried').waitFor()
  check('Try it on a shared sheet reads it', (await page.locator('#xeplr-connections-tried').textContent()) === 'Signed in as reader@acme-data.iam.gserviceaccount.com and can read "Sales 2026".')
  if (shots) await page.screenshot({ path: shots + '/2-form.png' })
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await page.locator('[data-xeplr-connection]').waitFor()

  console.log('\nthe list, editing, reload')
  const item = page.locator('[data-xeplr-connection]').first()
  check('the list says what it is', (await item.locator('.xeplr-connections-type').textContent()) === 'Google Sheets')
  check('...the address to share with, to copy', (await item.locator('code').textContent()) === keyFile.client_email && await item.getByRole('button', { name: 'Copy' }).isVisible())
  check('...and what to do with it', await item.getByText('Share each sheet with reader@acme-data.iam.gserviceaccount.com (Viewer is enough).').isVisible())
  check('...not tried yet', (await item.locator('.xeplr-connections-status').textContent()) === 'Not tried')
  check('saving closed the form and the URL', !new URL(page.url()).searchParams.get('connection'))
  if (shots) await page.screenshot({ path: shots + '/3-list.png' })

  await item.getByRole('button', { name: 'Edit' }).click()
  await page.getByRole('heading', { name: 'Edit Sales sheets' }).waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('heading', { name: 'Edit Sales sheets' }).waitFor({ timeout: 5000 }).catch(() => {})
  check('a reload lands on the same open form', await page.getByRole('heading', { name: 'Edit Sales sheets' }).isVisible())
  check('the saved key is never sent back — only that one is saved', await form.getByText('A file is saved. Choose another to replace it.').isVisible() && !(await page.content()).includes('PRIVATE KEY'))
  check('the key file is not asked for again', (await form.getByText('Key file').locator('..').locator('.xeplr-connections-muted', { hasText: '(optional)' }).count()) === 1)
  await page.getByLabel('Name').fill('Sales sheets 2026')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.getByText('Sales sheets 2026', { exact: true }).waitFor()
  await page.locator('[data-xeplr-connection]').first().getByRole('button', { name: 'Test' }).click()
  await page.locator('.xeplr-connections-status', { hasText: 'Works' }).waitFor({ timeout: 10000 }).catch(() => {})
  check('Test with the kept key works, and the list says so', (await page.locator('.xeplr-connections-status').first().textContent()) === 'Works')

  console.log('\nremoving')
  await page.locator('[data-xeplr-connection]').first().getByRole('button', { name: 'Remove' }).click()
  const yes = page.getByRole('button', { name: 'Yes, remove' })
  check('Remove asks first', await yes.isVisible())
  await yes.click()
  await page.getByText('No connections yet.').waitFor()
  check('then it is gone', (await page.locator('[data-xeplr-connection]').count()) === 0)

  console.log('\nlayout')
  await page.getByRole('button', { name: '+ Add a connection' }).click()
  await page.locator('[data-xeplr-type="shopify"]').click()
  const tokenOnly = await page.getByLabel('Sign in with').selectOption('token').then(() => page.locator('#xeplr-connections-form input[name]').evaluateAll((els) => els.map((e) => e.name)))
  check('a choice shows only its own boxes (Shopify by token)', tokenOnly.join() === 'label,shop,accessToken', tokenOnly.join())
  check('a choice never says "(optional)": it always has a value', (await page.locator('#xeplr-connections-form label', { hasText: 'Sign in with' }).textContent()) === 'Sign in with')
  const widths = await page.locator('#xeplr-connections-form input[name], #xeplr-connections-form select').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().width)))
  check('every box in the form is the same width', new Set(widths).size === 1, widths.join())
  check('no button label wraps', await page.evaluate(() => [...document.querySelectorAll('.xeplr-connections button')].every((b) => b.scrollHeight <= b.clientHeight + 2 || getComputedStyle(b).whiteSpace !== 'nowrap')))
  console.log('\nthe fields in a host\'s own form (BI\'s Add connection)')
  await page.goto(dev.url + '/embedded', { waitUntil: 'networkidle' })
  const host = page.locator('#host-form')
  await host.locator('input[type="file"]').waitFor()
  await host.getByRole('button', { name: 'Build' }).click()
  check('every problem shows beside its box', await host.getByText('Key file is needed.').isVisible())
  await host.locator('input[type="file"]').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(keyFile)) })
  await host.locator('input[type="file"][data-xeplr-chosen="k.json"]').waitFor({ timeout: 5000 }).catch(() => {})
  await host.getByLabel('A sheet to try').fill('https://docs.google.com/spreadsheets/d/SharedSheet1234567890abc/edit')
  await host.getByRole('button', { name: 'Build' }).click()
  await page.locator('#built').waitFor({ timeout: 5000 }).catch(() => {})
  check('the login is built with the server\'s engine', (await page.locator('#built').textContent().catch(() => '')) === JSON.stringify({ email: keyFile.client_email, testSheet: 'https://docs.google.com/spreadsheets/d/SharedSheet1234567890abc/edit' }))
  check('outside the page, the host\'s look applies (no dark boxes)', await host.getByLabel('A sheet to try').evaluate((el) => getComputedStyle(el).backgroundColor) !== 'rgb(16, 19, 26)')

  console.log('\none connection added from a host\'s form (NewConnectionPage)')
  await page.goto(dev.url + '/new', { waitUntil: 'networkidle' })
  const one = page.locator('#xeplr-connections-form')
  await one.waitFor()
  const boxes = await one.locator('input[name]').evaluateAll((els) => els.map((e) => e.name))
  check('the type is chosen, and the choice given (token) shows only its boxes', boxes.join() === 'label,shop,accessToken', boxes.join())
  check('no type picker, no list', (await page.locator('#xeplr-connections-types, #xeplr-connections-list').count()) === 0)
  await one.getByRole('button', { name: 'Add' }).click()
  check('every problem shows', await one.getByText('Give it a name.').isVisible())
  await page.locator('#xeplr-connections-label').fill('Host store')
  await one.getByLabel('Shop address').fill('host-store.myshopify.com')
  await one.getByLabel('Access token').fill('shpat_hostform123')
  await one.getByRole('button', { name: 'Add' }).click()
  await page.locator('#added').waitFor({ timeout: 5000 }).catch(() => {})
  check('Add saves it and hands back the saved one', (await page.locator('#added').textContent().catch(() => '')) === 'Host store has an id')
  check('it is saved for real', (await page.evaluate(() => fetch('/api/connections/').then((r) => r.json()))).dataArray.some((c) => c.label === 'Host store'))
  await page.goto(dev.url + '/new', { waitUntil: 'networkidle' })
  await page.locator('#xeplr-connections-form').getByRole('button', { name: 'Cancel' }).click()
  check('Cancel is the host\'s', await page.locator('#cancelled').isVisible())
  check('nothing logged an error', errors.length === 0, errors.join(' | '))
} finally {
  await browser.close()
  await dev.close()
  google.close()
  const admin = require('knex')({ client: 'pg', connection: { database: 'postgres' } })
  await admin.raw('DROP DATABASE IF EXISTS ??', [DB])
  await admin.destroy()
}

const failed = results.filter(([, ok]) => !ok)
console.log(`\n${results.length - failed.length}/${results.length} passed`)
if (failed.length) process.exit(1)
