// THE READY-MADE PAGE: controller + design, checked. A design missing what
// the page needs is not drawn half-working; the page says what is missing.
import { useDesignCheck } from '@xeplr/ui-utils'
import { useConnections } from './useConnections.js'
import { useNewConnection } from './useNewConnection.js'
import { CONNECTIONS_RULES, CONNECTION_FORM_RULES } from './validateDesign.js'
import { ConnectionsScreen, NewConnectionScreen } from './designs/ConnectionsScreen.jsx'

function Broken({ missing }) {
  return (
    <div className="xeplr-connections xeplr-connections-broken" role="alert">
      <h1>ConnectionsPage: this design cannot be used</h1>
      <p>It is missing what the page needs:</p>
      <ul>{missing.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  )
}

/**
 * The Connections page. Props:
 *   api     createConnectionsApi({ fetch: authFetch, base: '/api/connections' })
 *   design  optional: your own design, given { c, title }
 *   title   optional heading (default 'Connections')
 *   urlKey  optional query key for what is open (default 'connection')
 */
export function ConnectionsPage({ api, design, title, urlKey }) {
  const c = useConnections({ api, urlKey })
  const check = useDesignCheck(CONNECTIONS_RULES, c)
  const View = design || ConnectionsScreen
  if (check.missing.length) return <Broken missing={check.missing} />
  return <div ref={check.ref}><View c={c} title={title} /></div>
}

/**
 * One new connection, added from somewhere else — "＋ New webhook" beside a
 * host form's "Post to" box, in the host's popup. The Connections page's own
 * form, of one type, with some values chosen already. Props:
 *   api       createConnectionsApi(…)
 *   type      the type's name ('slack')
 *   values    optional: values chosen already ({ postsWith: 'webhook' })
 *   onSaved   (saved) once it is added — saved.id, saved.label
 *   onCancel  () Cancel
 *   design    optional: your own design, given { c }
 */
export function NewConnectionPage({ api, type, values, onSaved, onCancel, design }) {
  const c = useNewConnection({ api, type, values, onSaved, onCancel })
  const check = useDesignCheck(CONNECTION_FORM_RULES, c)
  const View = design || NewConnectionScreen
  if (check.missing.length) return <Broken missing={check.missing} />
  return <div ref={check.ref}><View c={c} /></div>
}
