// THE DEV APP: the page (Vite) and the REAL @xeplr/connections routes, on a
// local Postgres, in one process. Not published.
//
//   npm run dev                  → http://localhost:19110, database xeplr_ui_connections_dev
//
// The browser check (test/page.check.js) starts it with its own database and a
// stand-in for Google's addresses; `npm run dev` talks to the real Google.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import express from 'express'
import { createServer as createVite } from 'vite'

const require = createRequire(import.meta.url)
const root = fileURLToPath(new URL('..', import.meta.url))

/**
 * @param {{ port?: number, database?: string, key?: string, before?: (connections) => void }} opts
 * @returns {Promise<{ url, close, knex }>}
 */
export async function startDev({ port = 19110, database = 'xeplr_ui_connections_dev', key, before } = {}) {
  const knexLib = require('knex')
  const admin = knexLib({ client: 'pg', connection: { database: 'postgres' } })
  const exists = await admin('pg_database').where({ datname: database }).first()
  if (!exists) await admin.raw('CREATE DATABASE ??', [database])
  await admin.destroy()
  const knex = knexLib({ client: 'pg', connection: { database, user: os.userInfo().username } })

  const connections = require('@xeplr/connections')
  for (const f of fs.readdirSync(connections.migrationsDir).sort()) await knex.raw(fs.readFileSync(path.join(connections.migrationsDir, f), 'utf8'))
  // A key that lasts between runs of `npm run dev`, kept out of git.
  const keyFile = path.join(root, 'dev', '.dev-key')
  process.env.ENCRYPTION_KEY = key || (fs.existsSync(keyFile) ? fs.readFileSync(keyFile, 'utf8').trim() : (() => { const k = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(keyFile, k); return k })())
  const db = require('@xeplr/db')
  db.bindModels(knex)
  db.registerMTs({ l1: { name: 'companyId', header: 'x-company-id' } })
  connections.configure()
  if (before) await before(connections)

  const app = express()
  app.use('/api', express.json({ limit: '1mb' }), (req, res, next) => db.runWithMt({ mtId1: 'dev' }, next))
  app.use('/api/connections', connections.router({ requireApi: () => (req, res, next) => next() }))
  app.use('/api', (err, req, res, next) => res.status(err.status || 500).json({ message: err.message, code: err.code }))
  const vite = await createVite({ root, configFile: false, plugins: [(await import('@vitejs/plugin-react')).default()], server: { middlewareMode: true }, appType: 'spa', logLevel: 'error' })
  app.use(vite.middlewares)
  const server = await new Promise((resolve) => { const s = app.listen(port, '127.0.0.1', () => resolve(s)) })
  const url = 'http://127.0.0.1:' + server.address().port
  return { url, knex, close: async () => { server.close(); await vite.close(); await knex.destroy() } }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dev = await startDev()
  console.log('Connections page: ' + dev.url)
}
