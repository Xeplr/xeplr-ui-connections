// ONE TYPE'S FIELDS, FOR A HOST'S OWN FORM — the controller. No JSX.
//
// For a form that is not the Connections page (BI's Add connection): it keeps
// the values typed for one connection type, reads a chosen key file as text,
// says every problem at once, and builds the login with the server's own
// engine. Draw it with designs/ConnectionFields.jsx.
//
//   type        one entry of GET /types: { name, label, fields }
//   secretsSet  the secrets already saved (an edit): they may stay empty
// → { form, fields, errors, dirty, set(name, value), setFile(name, file), check() → ok, login() → { login, columns }, reset() }
import { useCallback, useMemo, useState } from 'react'
import { blankForm, shownFields, loginOf } from './connectionForm.js'
import engine from '@xeplr/connections/fields'

export function useConnectionFields({ type, secretsSet }) {
  const start = useCallback(() => ({ ...(type ? blankForm(type) : { values: {}, fileNames: {} }), secretsSet: secretsSet || [] }), [type, secretsSet])
  const [form, setForm] = useState(start)
  const [errors, setErrors] = useState({})
  const [dirty, setDirty] = useState(false)
  // A different type starts afresh.
  const [forType, setForType] = useState(type && type.name)
  if ((type && type.name) !== forType) { setForType(type && type.name); setForm(start()); setErrors({}); setDirty(false) }

  const fields = useMemo(() => (type ? shownFields(type, form) : []), [type, form])
  const edited = useCallback((name) => {
    setDirty(true)
    setErrors((e) => { if (!e[name]) return e; const n = { ...e }; delete n[name]; return n })
  }, [])
  const set = useCallback((name, value) => { setForm((f) => ({ ...f, values: { ...f.values, [name]: value } })); edited(name) }, [edited])
  const setFile = useCallback(async (name, file) => {
    if (!file) return
    const text = await file.text()
    setForm((f) => ({ ...f, values: { ...f.values, [name]: text }, fileNames: { ...f.fileNames, [name]: file.name } }))
    edited(name)
  }, [edited])
  const check = useCallback(() => {
    const found = type ? engine.problems(type.fields, form.values, form.secretsSet) : {}
    setErrors(found)
    return Object.keys(found).length === 0
  }, [type, form])
  const login = useCallback(() => loginOf(type, form), [type, form])
  const reset = useCallback(() => { setForm(start()); setErrors({}); setDirty(false) }, [start])

  return { form, fields, errors, dirty, set, setFile, check, login, reset }
}
