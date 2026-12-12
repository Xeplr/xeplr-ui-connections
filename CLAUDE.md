# @xeplr/ui-connections — map

The Connections page over `@xeplr/connections`' routes. Strict MVC. The form is drawn from each type's
`fields` (GET /types); which show and what is wrong come from `@xeplr/connections/fields` (the server's file).

## Where things are
Model (no React; also `@xeplr/ui-connections/model` via `src/model.js`):
- `src/connectionsApi.js` — `createConnectionsApi({ fetch, base })` → `types`, `list(type)`, `get`, `add`, `save`, `remove`, `test`, `tryNew`; each takes `{ signal }`
- `src/connectionForm.js` — `blankForm`, `editForm`, `shownFields`, `formProblems` (+ the name), `bodyOf` (only shown fields; empty saved secrets left out; type only on add), `isSecret`, `keptText`, `statusOf`
Controller: `src/useConnectionForm.js` — one form's state, no URL (`open(type, saved?, values?)`, `set`, `setFile`, `save`, `tryIt`, `clear`); `src/useConnections.js` — built on it; URL `?connection=` (`new`, `new:<type>`, `<id>`) decides what is open; form state, `setFile` (reads the file's text), `save`, `tryIt` (aborts when the form closes), `test`, `remove` (raiseConfirm), `copy`
Controller for adding from a host's form: `src/useNewConnection.js` — `{ api, type, values, onSaved, onCancel }`, loads the types, opens the form.
Controller for a host's own form: `src/useConnectionFields.js` — one type's values, `setFile`, `check()` (every problem), `login()` (`loginOf`, the server's engine), `reset`
Design: `src/designs/ConnectionFields.jsx` (`{ f }`: the fields alone, plain markup — the page and BI's form both draw with it), `src/designs/ConnectionsScreen.jsx` (`{ c, title }`: list, type picker, form in a `Window`; also exports `ConnectionForm` (the form alone) and `NewConnectionScreen` (`{ c }`, no window, class `xeplr-connections-inline`)) + `connections.css` (`xeplr-connections-*`, `--xc-*` read the `--xeplr-*` theme, dark without one)
Rules: `src/validateDesign.js` — `CONNECTIONS_RULES` (= the page's + `CONNECTION_FORM_RULES`). Page: `src/pages.jsx` — `ConnectionsPage`, `NewConnectionPage` (checked against `CONNECTION_FORM_RULES`) (controller + `useDesignCheck` + design, `Broken` when something is missing)
Dev: `dev/server.js` — `startDev({ port, database, key, before })`: Vite + the REAL routes on local Postgres; `dev/main.jsx` mounts the page

## To change X, edit Y
- A type's fields or words → `@xeplr/connections` `lib/types/<type>.js` (not here)
- How a field kind is drawn → `designs/ConnectionFields.jsx` → `Field`
- What is sent → `connectionForm.js` → `bodyOf`
- What a design must have → `validateDesign.js` (+ the id in the default design)

## Rules and traps
- `useUrlState`'s setter changes with the query: the URL effect reads it through `setOpenRef`, or it loops forever.
- Secrets live only in the open form; a saved one is never sent back (`secretsSet` says it is there).
- Never copy the server's field logic here: import `@xeplr/connections/fields`.
- connections.css is scoped under `.xeplr-connections` (the page's root): `ConnectionFields` in a host's form takes the host's styles. Keep every new rule scoped.
- `fetch` is the app's `authFetch` (parsed JSON; throws with `.status`).

## Test
`npm test` — `test/model.test.js` (real routes through `startDev`, a throwaway Postgres DB). `npm run test:browser` — `test/page.check.js`, Playwright over the real routes + local Google stand-in (38 checks incl. an embedded host form at `/embedded` and `NewConnectionPage` at `/new`; `SHOTS=dir` for screenshots).
