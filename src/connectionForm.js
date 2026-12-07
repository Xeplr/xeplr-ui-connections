// THE CONNECTION FORM, as data — no React.
//
// Which fields show and what is wrong with them come from the SERVER'S OWN
// field engine (@xeplr/connections/fields), so the form and the server can
// never disagree about a type. This file only adds what a form needs on top:
// a blank form, an edit form from what the server sent, and the body to send.

import engine from '@xeplr/connections/fields'

/** A blank form for a type: its defaults filled in. */
export function blankForm(type) {
  const values = {}
  for (const f of type.fields) if (f.default !== undefined) values[f.name] = f.default
  return { typeName: type.name, id: null, label: '', values, secretsSet: [], fileNames: {} }
}

/** An edit form from GET /:id. Secrets stay empty; secretsSet says they are saved. */
export function editForm(type, saved) {
  const base = blankForm(type)
  return { ...base, id: saved.id, label: saved.label || '', values: { ...base.values, ...(saved.values || {}) }, secretsSet: saved.secretsSet || [] }
}

/** The fields in use, given what was chosen (a field with `when`). */
export function shownFields(type, form) {
  return engine.visibleIn(type.fields, form.values)
}

/** Every problem, by field ('label' for the name). Empty: ready to send. */
export function formProblems(type, form) {
  const out = engine.problems(type.fields, form.values, form.secretsSet)
  if (!String(form.label || '').trim()) out.label = 'Give it a name.'
  return out
}

/** What POST / or PATCH /:id takes. Only the fields in use; an empty saved secret is left out (kept). */
export function bodyOf(type, form) {
  const values = {}
  for (const f of shownFields(type, form)) {
    const v = form.values[f.name]
    if (v === undefined || v === '') continue
    values[f.name] = v
  }
  const body = { label: String(form.label || '').trim(), values }
  if (!form.id) body.connectionType = type.name
  return body
}

/**
 * The login the fields make, as the server would build it (the same engine):
 * { login, columns }. For a host that saves the login itself (BI sends
 * `connection`), rather than the values. Throws the first problem.
 */
export function loginOf(type, form) {
  return engine.build(type.fields, form.values)
}

/** Is the field a secret the form must never show (a password box, a key file)? */
export function isSecret(field) {
  return field.kind === 'secret' || field.kind === 'file'
}

/** What a secret's box says when one is saved and nothing new was typed. */
export function keptText(field) {
  return field.kind === 'file' ? 'A file is saved. Choose another to replace it.' : 'Saved. Leave empty to keep it.'
}

/** A saved connection's state, in words, and its tone. */
export function statusOf(c) {
  if (c.status === 'ok') return { text: 'Works', tone: 'good' }
  if (c.status === 'failed') return { text: 'Did not work', tone: 'bad' }
  return { text: 'Not tried', tone: 'quiet' }
}
