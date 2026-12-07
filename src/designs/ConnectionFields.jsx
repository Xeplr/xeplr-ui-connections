// A CONNECTION TYPE'S FIELDS — presentation only, for any form: the
// Connections page's, or a host's own (BI's Add connection draws Google Sheets
// and Shopify with it). Everything arrives as props:
//   f   { form: { values, secretsSet, fileNames }, fields, errors, set, setFile }
//       — useConnectionFields, or useConnections (same shape)
//
// Plain label / input / help markup. Its looks come from connections.css only
// inside `.xeplr-connections`; anywhere else the host's own form styles apply.
import { isSecret, keptText } from '../connectionForm.js'

export function ConnectionFields({ f }) {
  return <>{f.fields.map((field) => <Field key={field.name} c={f} f={field} />)}</>
}

function Field({ c, f }) {
  const err = c.errors[f.name]
  const value = c.form.values[f.name] === undefined ? '' : c.form.values[f.name]
  const kept = isSecret(f) && c.form.secretsSet.includes(f.name) && value === ''
  const id = 'xeplr-connections-field-' + f.name.replace(/\W/g, '-')
  let input
  if (f.kind === 'select') {
    input = (
      <select id={id} name={f.name} value={value} onChange={(e) => c.set(f.name, e.target.value)}>
        {f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )
  } else if (f.kind === 'file') {
    // The box names the chosen file itself; below it only what is saved.
    const chosen = c.form.fileNames[f.name]
    input = (
      <div className="xeplr-connections-file">
        <input id={id} name={f.name} type="file" accept={f.accept} aria-invalid={Boolean(err)} data-xeplr-chosen={chosen || ''} onChange={(e) => c.setFile(f.name, e.target.files && e.target.files[0])} />
        {kept && !chosen ? <span className="xeplr-connections-muted">{keptText(f)}</span> : null}
      </div>
    )
  } else if (f.kind === 'json' || f.kind === 'textarea') {
    input = <textarea id={id} name={f.name} rows={3} value={value} placeholder={f.placeholder} spellCheck={false} aria-invalid={Boolean(err)} onChange={(e) => c.set(f.name, e.target.value)} />
  } else {
    const secret = f.kind === 'secret'
    input = (
      <input
        id={id} name={f.name} type={secret ? 'password' : 'text'} inputMode={f.kind === 'number' ? 'numeric' : undefined}
        value={value} placeholder={kept ? keptText(f) : f.placeholder} autoComplete={secret ? 'new-password' : 'off'} spellCheck={false}
        aria-invalid={Boolean(err)} onChange={(e) => c.set(f.name, e.target.value)}
      />
    )
  }
  return (
    <div className="xeplr-connections-field">
      {/* Optional: not required, or a saved secret that may stay empty. A choice always has a value: never. */}
      <label htmlFor={id}>{f.label}{(!f.required || kept) && f.kind !== 'select' ? <span className="xeplr-connections-muted"> (optional)</span> : null}</label>
      {input}
      {err ? <span className="xeplr-connections-bad xeplr-connections-small" role="alert">{err}</span> : f.help ? <span className="xeplr-connections-small">{f.help}</span> : null}
    </div>
  )
}
