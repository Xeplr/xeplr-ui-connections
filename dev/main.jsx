// The page on its own, over the REAL @xeplr/connections routes (dev/server.js
// serves them from a local Postgres). Not published.
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ConnectionsPage, createConnectionsApi, useConnectionFields, ConnectionFields } from '../src/index.js'

// What @xeplr/ui-account's authFetch does, minus the sign-in: JSON in and out,
// a refusal thrown with its status.
async function devFetch(path, opts = {}) {
  const res = await fetch(path, { ...opts, headers: { 'content-type': 'application/json' } })
  const body = await res.json().catch(() => null)
  if (!res.ok) { const err = new Error((body && body.message) || res.statusText); err.status = res.status; throw err }
  return body
}

const api = createConnectionsApi({ fetch: devFetch, base: '/api/connections' })

// /embedded: a HOST'S OWN form (as BI's Add connection) drawing one type's
// fields with ConnectionFields — its own plain look, not the page's.
function Embedded() {
  const [type, setType] = useState(null)
  const [built, setBuilt] = useState(null)
  useEffect(() => { api.types().then((all) => setType(all.find((t) => t.name === 'google_sheets'))) }, [])
  const f = useConnectionFields({ type })
  if (!type) return null
  return (
    <form id="host-form" style={{ background: '#fff', color: '#111', padding: 20 }} onSubmit={(e) => { e.preventDefault(); if (f.check()) setBuilt(f.login()) }}>
      <ConnectionFields f={f} />
      <button type="submit">Build</button>
      {built ? <pre id="built">{JSON.stringify({ email: built.login.key && JSON.parse(built.login.key).client_email, testSheet: built.login.testSheet })}</pre> : null}
    </form>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      {window.location.pathname === '/embedded' ? <Embedded /> : <ConnectionsPage api={api} />}
    </BrowserRouter>
  </StrictMode>
)
