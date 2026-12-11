// THE CONNECTIONS PAGE — presentation only. Everything arrives as props:
//   c      useConnections: { types, list, picking, form, type, fields, errors, … }
//   title  the page's heading
//
// A list of what is saved (each says what it is, where it goes, and whether
// it works); "Add a connection" asks WHAT first — Google Sheets, Shopify, a
// database — then shows only that type's fields, in its own words.
// Secrets are typed, never shown.
import { statusOf } from '../connectionForm.js'
import { ConnectionFields } from './ConnectionFields.jsx'
import './connections.css'

export function ConnectionsScreen({ c, title = 'Connections' }) {
  return (
    <div className="xeplr-connections">
      <header className="xeplr-connections-top">
        <h1 className="xeplr-connections-title">{title}</h1>
        <span className="xeplr-connections-grow" />
        <button type="button" id="xeplr-connections-add" className="xeplr-connections-primary" onClick={c.openAdd}>+ Add a connection</button>
      </header>
      <p className="xeplr-connections-muted">The systems this app reads from and writes to. Passwords and keys are stored encrypted and never shown again.</p>
      {c.error ? <p className="xeplr-connections-bad" role="alert">{c.error}</p> : null}
      {c.loading ? <p className="xeplr-connections-muted">Reading…</p> : null}
      {c.list ? <List c={c} /> : null}
      {c.picking && c.types ? <Picker c={c} /> : null}
      {c.form && c.type ? <Form c={c} /> : null}
    </div>
  )
}

function List({ c }) {
  if (!c.list.length) {
    return (
      <section id="xeplr-connections-list" className="xeplr-connections-empty">
        <p>No connections yet.</p>
        <p className="xeplr-connections-muted">Add one for each system to read from: a Google Sheet, a Shopify store, a database, another system's API.</p>
      </section>
    )
  }
  return (
    <ul id="xeplr-connections-list" className="xeplr-connections-list">
      {c.list.map((x) => {
        const s = statusOf(x)
        return (
          <li key={x.id} className="xeplr-connections-item" data-xeplr-connection={x.id}>
            <div className="xeplr-connections-item-main">
              <div className="xeplr-connections-item-head">
                <b className="xeplr-connections-name">{x.label}</b>
                <span className="xeplr-connections-type">{x.typeLabel}</span>
                <span className={'xeplr-connections-status is-' + s.tone}>{s.text}</span>
              </div>
              {x.summary ? (
                <div className="xeplr-connections-summary">
                  <code>{x.summary}</code>
                  {x.hint ? <button type="button" className="xeplr-connections-link" onClick={() => c.copy(x.summary)}>Copy</button> : null}
                </div>
              ) : null}
              {x.hint ? <p className="xeplr-connections-hint">{x.hint}</p> : null}
            </div>
            <span className="xeplr-connections-actions">
              <button type="button" data-xeplr-action="test" disabled={c.testing === x.id} onClick={() => c.test(x)}>{c.testing === x.id ? 'Testing…' : 'Test'}</button>
              <button type="button" data-xeplr-action="edit" onClick={() => c.openEdit(x)}>Edit</button>
              <button type="button" data-xeplr-action="remove" className="is-danger" onClick={() => c.remove(x)}>Remove</button>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Window({ c, label, children }) {
  return (
    <div className="xeplr-connections-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) c.close() }}>
      <div className="xeplr-connections-window" role="dialog" aria-modal="true" aria-label={label} onKeyDown={(e) => { if (e.key === 'Escape') c.close() }}>
        {children}
      </div>
    </div>
  )
}

function Picker({ c }) {
  return (
    <Window c={c} label="What do you want to connect?">
      <h2>What do you want to connect?</h2>
      <div id="xeplr-connections-types" className="xeplr-connections-types">
        {c.types.map((t) => (
          <button type="button" key={t.name} data-xeplr-type={t.name} className="xeplr-connections-typecard" onClick={() => c.pick(t.name)}>
            <b>{t.label}</b>
            <span>{t.description}</span>
          </button>
        ))}
      </div>
      <div className="xeplr-connections-row">
        <span />
        <button type="button" onClick={c.close}>Cancel</button>
      </div>
    </Window>
  )
}

function Form({ c }) {
  return (
    <Window c={c} label={formTitle(c)}>
      <ConnectionForm c={c} />
    </Window>
  )
}

function formTitle(c) {
  return c.form.id ? 'Edit ' + c.form.label : 'Add ' + c.type.label
}

/**
 * The add / edit form alone, no window around it: the page puts it in its
 * window, a host's popup (NewConnectionPage) draws it where it is.
 */
export function ConnectionForm({ c }) {
  const editing = Boolean(c.form.id)
  return (
    <>
      <h2>{formTitle(c)}</h2>
      {!editing && c.type.description ? <p className="xeplr-connections-muted">{c.type.description}</p> : null}
      <form id="xeplr-connections-form" onSubmit={c.save} noValidate>
        <div className="xeplr-connections-field">
          <label htmlFor="xeplr-connections-label">Name</label>
          <input id="xeplr-connections-label" name="label" value={c.form.label} placeholder={'e.g. ' + (c.type.name === 'google_sheets' ? 'Sales sheets' : c.type.label)} autoComplete="off" aria-invalid={Boolean(c.errors.label)} onChange={(e) => c.setLabel(e.target.value)} />
          {c.errors.label ? <span className="xeplr-connections-bad xeplr-connections-small" role="alert">{c.errors.label}</span> : null}
        </div>
        <ConnectionFields f={c} />
        {c.errors.form ? <p className="xeplr-connections-bad" role="alert">{c.errors.form}</p> : null}
        {c.tried ? <p id="xeplr-connections-tried" className={c.tried.ok ? 'xeplr-connections-good' : 'xeplr-connections-bad'} role="status">{c.tried.message}</p> : null}
        <div className="xeplr-connections-row">
          <button type="button" id="xeplr-connections-try" onClick={c.tryIt} disabled={c.trying}>{c.trying ? 'Trying…' : 'Try it'}</button>
          <span className="xeplr-connections-row-right">
            <button type="button" onClick={c.close}>Cancel</button>
            <button type="submit" id="xeplr-connections-save" className="xeplr-connections-primary" disabled={c.busy}>{c.busy ? 'Saving…' : editing ? 'Save' : 'Add'}</button>
          </span>
        </div>
      </form>
    </>
  )
}

/** One new connection, drawn where the host puts it (in its popup): { c } from useNewConnection. */
export function NewConnectionScreen({ c }) {
  return (
    <div className="xeplr-connections xeplr-connections-inline">
      {c.error ? <p className="xeplr-connections-bad" role="alert">{c.error}</p> : null}
      {c.loading ? <p className="xeplr-connections-muted">Reading…</p> : null}
      {c.form && c.type ? <ConnectionForm c={c} /> : null}
    </div>
  )
}
