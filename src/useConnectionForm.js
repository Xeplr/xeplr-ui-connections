// ONE CONNECTION'S FORM — its controller: add or edit one, Try it, Save. No
// JSX, no URL. The Connections page drives it from the address
// (useConnections); a host's popup ("＋ New webhook" beside a dropdown) drives
// it directly (useNewConnection).
//
// Secrets live only in the open form and are dropped when it saves or
// closes; they are never logged.
//
//   api      createConnectionsApi()
//   onSaved  (saved, { added }) after a Save: the connection the server answered with
// → { form, type, fields, errors, busy, trying, tried,
//     open(type, saved?, values?), clear(), setLabel, set(name, value), setFile(name, file), save(e), tryIt }
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { raiseSnackbar } from '@xeplr/ui-utils'
import { blankForm, editForm, shownFields, formProblems, bodyOf } from './connectionForm.js'

export function useConnectionForm({ api, onSaved }) {
  const [form, setForm] = useState(null)
  const [type, setType] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [trying, setTrying] = useState(false)
  const [tried, setTried] = useState(null)       // { ok, message } of Try it, for the form as it is
  const tryCtl = useRef(null)
  const savedRef = useRef(onSaved); savedRef.current = onSaved

  const stopTrying = useCallback(() => { if (tryCtl.current) { tryCtl.current.abort(); tryCtl.current = null; setTrying(false) } }, [])

  /** Open a form: a new one of `t` (with `values` chosen already), or `saved` to edit. */
  const open = useCallback((t, saved, values) => {
    stopTrying()
    setErrors({}); setTried(null); setBusy(false)
    setType(t || null)
    if (!t) { setForm(null); return }
    const f = saved ? editForm(t, saved) : blankForm(t)
    setForm(values ? { ...f, values: { ...f.values, ...values } } : f)
  }, [stopTrying])
  const clear = useCallback(() => open(null), [open])

  // Leaving stops a Try it that is still waiting.
  useEffect(() => stopTrying, [stopTrying])

  const fields = useMemo(() => (type && form ? shownFields(type, form) : []), [type, form])

  const edited = useCallback((name) => {
    setTried(null)
    setErrors((e) => { if (!e[name]) return e; const n = { ...e }; delete n[name]; delete n.form; return n })
  }, [])
  const setLabel = useCallback((label) => { setForm((f) => ({ ...f, label })); edited('label') }, [edited])
  const set = useCallback((name, value) => { setForm((f) => ({ ...f, values: { ...f.values, [name]: value } })); edited(name) }, [edited])
  const setFile = useCallback(async (name, file) => {
    if (!file) return
    const text = await file.text()
    setForm((f) => ({ ...f, values: { ...f.values, [name]: text }, fileNames: { ...f.fileNames, [name]: file.name } }))
    edited(name)
  }, [edited])

  const save = useCallback(async (e) => {
    if (e && e.preventDefault) e.preventDefault()
    if (!form || !type || busy) return
    const found = formProblems(type, form)
    setErrors(found)
    if (Object.keys(found).length) return
    setBusy(true)
    try {
      const body = bodyOf(type, form)
      const added = !form.id
      const saved = added ? await api.add(body) : await api.save(form.id, body)
      raiseSnackbar((added ? 'Added ' : 'Saved ') + saved.label + '.' + (saved.hint ? ' ' + saved.hint : ''), { design: 'success', duration: saved.hint ? 10000 : 4000 })
      setBusy(false)
      if (savedRef.current) savedRef.current(saved, { added })
    } catch (err) {
      setBusy(false)
      setErrors({ form: err.message })
    }
  }, [api, form, type, busy])

  const tryIt = useCallback(async () => {
    if (!form || !type) return
    const found = formProblems(type, { ...form, label: form.label || 'try' })
    setErrors(found)
    if (Object.keys(found).length) return
    stopTrying()
    const ctl = new AbortController()
    tryCtl.current = ctl
    setTrying(true)
    setTried(null)
    try {
      const body = { ...bodyOf(type, form), connectionType: type.name }
      if (form.id) body.id = form.id
      setTried(await api.tryNew(body, { signal: ctl.signal }))
    } catch (err) {
      if (!ctl.signal.aborted) setTried({ ok: false, message: err.message })
    } finally {
      if (tryCtl.current === ctl) { tryCtl.current = null; setTrying(false) }
    }
  }, [api, form, type, stopTrying])

  return { form, type, fields, errors, busy, trying, tried, open, clear, setLabel, set, setFile, save, tryIt }
}
