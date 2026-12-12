# @xeplr/ui-connections

The Connections page of a xeplr app, over
[`@xeplr/connections`](https://www.npmjs.com/package/@xeplr/connections).

- **"Add a connection" asks what you are connecting first:** Google Sheets,
  Shopify, a database, another system's API, an S3 bucket. It then shows only
  that type's fields, in that type's own words. For Google Sheets, that means
  one box for the key file Google gives you, nothing about addresses.
- **Try it** checks what you typed before you save. Google Sheets says which
  address to share each sheet with.
- **The list** says what each connection is, where it goes and whether it
  works, with Test, Edit and Remove.
- **Secrets never come back.** An edit says "Saved. Leave empty to keep it."
- **What is open lives in the URL** (`?connection=new:google_sheets`,
  `?connection=<id>`), so a refresh lands on the same form and Back closes
  it.
- **Follows the app's theme.** Its colours come from `@xeplr/ui-account`'s `--xeplr-*` theme (whichever one the person picked in the settings menu); without one it is dark. An app can still restyle it with the `--xc-*` variables.

```
npm install @xeplr/ui-connections
```

Peers: `react`, `react-router-dom`, `@xeplr/ui-utils` (^1.2).

## Use the page

```jsx
import { authFetch } from '@xeplr/ui-account'
import { ConnectionsPage, createConnectionsApi } from '@xeplr/ui-connections'

const api = createConnectionsApi({ fetch: authFetch, base: '/api/connections' })

<Route path="/connections" element={<ConnectionsPage api={api} />} />
```

`base` is where the app mounts `@xeplr/connections`' router. The page
needs a Router above it.

## Or bring your own design

The page is `useConnections` (the controller) drawn by `ConnectionsScreen`
(the design). Pass `design={MyScreen}`, which gets `{ c, title }`. Or use the
hook directly:

```js
const c = useConnections({ api })
// c.list, c.types, c.picking, c.form, c.type, c.fields, c.errors, c.tried …
// c.openAdd(), c.pick('google_sheets'), c.openEdit(x), c.set(name, value),
// c.setFile(name, file), c.tryIt(), c.save(), c.test(x), c.remove(x), c.copy(text)
```

A design must contain what `CONNECTIONS_RULES` lists, or the page shows
what is missing instead of a half-working form:
- the Add button (`#xeplr-connections-add`);
- the list (`#xeplr-connections-list`);
- a button per type (`[data-xeplr-type]` inside `#xeplr-connections-types`);
- inside `#xeplr-connections-form`:
  - the name box (`#xeplr-connections-label`);
  - Save (`#xeplr-connections-save`);
  - Try it (`#xeplr-connections-try`);
  - secrets in password or file inputs.

## Or only the fields, in your own form

A form of your own, such as BI's Add connection, can draw one type's
fields (Google Sheets, Shopify…) the way the page does:

```jsx
const f = useConnectionFields({ type })        // one entry of api.types()
<form onSubmit={(e) => { e.preventDefault(); if (f.check()) save(f.login().login) }}>
  <ConnectionFields f={f} />
</form>
```

`f.login()` builds the login with the server's own engine. The fields use
plain label, input and help markup, and outside the page your form's own
styles apply.

## Or add one from your own form — `NewConnectionPage`

When a form needs a connection that does not exist yet ("＋ New webhook" in
a dropdown), open the Add form right there, without leaving the form:

```jsx
import { NewConnectionPage } from '@xeplr/ui-connections'

<NewConnectionPage
  api={api}
  type="slack"                       // the type to add; required
  values={{ postsWith: 'webhook' }}  // optional: fields filled in already
  onSaved={(saved) => pick(saved)}   // the saved connection (label, id…)
  onCancel={close}
/>
```

It is the same form as the page's, with Try it and the same checks, drawn
without a window or the URL. Put it in your own popup. A design you pass
with `design` gets `{ c }` and must contain what `CONNECTION_FORM_RULES`
lists (the form, its fields, Save and Try it). The controller is
`useNewConnection({ api, type, values, onSaved, onCancel })`; the form
state alone, with no URL, is `useConnectionForm({ api, onSaved })`, which
`useConnections` is built on.

## Or only the model (no React)

```js
import { createConnectionsApi, blankForm, shownFields, formProblems, bodyOf } from '@xeplr/ui-connections/model'
```

Which fields show, and what is wrong with them, come from the server's own
field engine (`@xeplr/connections/fields`). The form can never disagree
with the server.

## Try it locally

`npm run dev` serves the page at http://localhost:19110 over the real
`@xeplr/connections` routes, with a local Postgres database
(`xeplr_ui_connections_dev`, made if missing). It talks to the real Google,
so a real key file works.

## Tests

- `npm test`: the model and the API client, against the real routes and a
  real Postgres (skipped, saying so, when there is none).
- `npm run test:browser`: the page in a real browser over the real routes.
  Google's addresses are a local stand-in with a real signed key. It checks:
  - Add asks what first;
  - Google Sheets asks only for its key;
  - Try it says who to share with;
  - a reload keeps the open form;
  - no secret comes back;
  - Remove asks first;
  - fields are the same width;
  - nothing logs an error;
  - `NewConnectionPage` from a host's form (`/new` on the dev page) saves
    for real and hands the saved connection back.

  `SHOTS=<folder>` also saves screenshots.
