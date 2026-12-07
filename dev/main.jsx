// The page on its own, over the REAL @xeplr/connections routes (dev/server.js
// serves them from a local Postgres). Not published.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ConnectionsPage, createConnectionsApi } from '../src/index.js'

// What @xeplr/ui-account's authFetch does, minus the sign-in: JSON in and out,
// a refusal thrown with its status.
async function devFetch(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { 'content-type': 'application/json' } })
  const body = await res.json().catch(() => null)
  if (!res.ok) { const err = new Error((body && body.message) || res.statusText); err.status = res.status; throw err }
  return body
}

const api = createConnectionsApi({ fetch: devFetch, base: '/api/connections' })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ConnectionsPage api={api} />
    </BrowserRouter>
  </StrictMode>
)
