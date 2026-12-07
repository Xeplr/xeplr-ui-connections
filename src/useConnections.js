// THE CONNECTIONS PAGE — its controller: the list, the types, the form that
// adds or edits one, Try it, Test and Remove. No JSX.
//
// WHAT IS OPEN LIVES IN THE URL (`?connection=`), so a refresh lands on the
// same screen and Back closes it:
//   new            choosing a type
//   new:<type>     adding one of that type (new:google_sheets)
//   <id>           editing that one
//
// Secrets live only in the open form and are dropped when it saves or
// closes; they are never logged. A key file is read in the browser and sent
// as its text — the same as typing it.
//
//   api     createConnectionsApi()
//   urlKey  the query key (default 'connection')
// → { types, list, loading, error, picking, form, type, fields, errors, busy, trying, tried, testing,
//     openAdd, pick(typeName), openEdit(c), close, setLabel, set(name, value), setFile(name, file),
//     save(e), tryIt, test(c), remove(c), copy(text), reload }
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { raiseConfirm, raiseSnackbar } from '@xeplr/ui-utils'
import { useUrlState } from '@xeplr/ui-utils/src/url/useUrlState.js'
import { blankForm, editForm, shownFields, formProblems, bodyOf } from './connectionForm.js'

export function useConnections({ api, urlKey = 'connection' }) {
  const [open, setOpen] = useUrlState(urlKey, { default: '' })
  // useUrlState gives a new setter as the query changes: the effect below must
  // not re-run for that (it resets the form), so it reads the latest from here.
  const setOpenRef = useRef(setOpen)
  setOpenRef.current = setOpen
  const [types, setTypes] = useState(null)
  const [list, setList] = useState(null)
  const [error, setError] = useState(null)
  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)
  const [trying, setTrying] = useState(false)
  const [tried, setTried] = useState(null)       // { ok, message } of Try it, for the form as it is
  const [testing, setTesting] = useState(null)   // the id being tested
  const tryCtl = useRef(null)

  const load = useCallback(() => api.list().then((l) => { setList(l); setError(null) }).catch((e) => setError(e.message)), [api])
  useEffect(() => {
    const ctl = new AbortController()
    api.types({ signal: ctl.signal }).then(setTypes).catch((e) => { if (!ctl.signal.aborted) setError(e.message) })
    load()
    return () => ctl.abort()
  }, [api, load])

  const typeOf = useCallback((name) => (types || []).find((t) => t.name === name) || null, [types])

  // The URL decides what is open; the form follows it.
  useEffect(() => {
    if (!types) return undefined
    const ctl = new AbortController()
    setErrors({})
    setTried(null)
    setBusy(false)
    if (!open || open === 'new') { setForm(null); return undefined }
    if (open.startsWith('new:')) {
      const t = typeOf(open.slice(4))
      setForm(t ? blankForm(t) : null)
      if (!t) setError('"' + open.slice(4) + '" connections are not offered here.')
      return undefined
    }
    setForm(null)
    api.get(open, { signal: ctl.signal }).then((saved) => {
      const t = typeOf(saved.connectionType)
      if (!t) { setError('"' + saved.typeLabel + '" connections are not offered here.'); return }
      setForm(editForm(t, saved))
    }).catch((e) => { if (!ctl.signal.aborted) { setError(e.message); setOpenRef.current('', { replace: true }) } })
    return () => ctl.abort()
  }, [open, types, typeOf, api])

  // Leaving the form stops a Try it that is still waiting.
  useEffect(() => () => { if (tryCtl.current) tryCtl.current.abort() }, [open])

  const type = form ? typeOf(form.typeName) : null
  const fields = useMemo(() => (type && form ? shownFields(type, form) : []), [type, form])

  const close = useCallback(() => { setForm(null); setOpen('') }, [setOpen])
  const openAdd = useCallback(() => setOpen('new'), [setOpen])
  const pick = useCallback((typeName) => setOpen('new:' + typeName, { replace: true }), [setOpen])
  const openEdit = useCallback((c) => setOpen(c.id), [setOpen])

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
      const saved = form.id ? await api.save(form.id, body) : await api.add(body)
      raiseSnackbar((form.id ? 'Saved ' : 'Added ') + saved.label + '.' + (saved.hint ? ' ' + saved.hint : ''), { design: 'success', duration: saved.hint ? 10000 : 4000 })
      close()
      load()
    } catch (err) {
      setBusy(false)
      setErrors({ form: err.message })
    }
  }, [api, form, type, busy, close, load])

  const tryIt = useCallback(async () => {
    if (!form || !type) return
    const found = formProblems(type, { ...form, label: form.label || 'try' })
    setErrors(found)
    if (Object.keys(found).length) return
    if (tryCtl.current) tryCtl.current.abort()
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
  }, [api, form, type])

  const test = useCallback(async (c) => {
    setTesting(c.id)
    try {
      const out = await api.test(c.id)
      raiseSnackbar(c.label + ': ' + out.message, { design: out.ok ? 'success' : 'error', duration: out.ok ? 6000 : 12000 })
    } catch (err) {
      raiseSnackbar(c.label + ': ' + err.message, { design: 'error', duration: 12000 })
    } finally {
      setTesting(null)
      load()
    }
  }, [api, load])

  const remove = useCallback(async (c) => {
    const yes = await raiseConfirm('Remove ' + c.label + '? Steps and jobs that use it will stop working.', { confirmLabel: 'Yes, remove', danger: true })
    if (!yes) return
    try {
      await api.remove(c.id)
      raiseSnackbar('Removed ' + c.label + '.', { design: 'success', duration: 4000 })
      if (form && form.id === c.id) close()
      load()
    } catch (err) {
      // 409: something still uses it — the server says what.
      raiseSnackbar(err.message, { design: 'error', duration: 12000 })
    }
  }, [api, form, close, load])

  const copy = useCallback(async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      raiseSnackbar('Copied ' + text, { design: 'success', duration: 3000 })
    } catch (e) {
      raiseSnackbar('Could not copy — select it and copy by hand.', { design: 'error', duration: 6000 })
    }
  }, [])

  return {
    types, list, loading: (!list || !types) && !error, error,
    picking: open === 'new', form, type, fields, errors, busy, trying, tried, testing,
    openAdd, pick, openEdit, close, setLabel, set, setFile, save, tryIt, test, remove, copy, reload: load
  }
}
