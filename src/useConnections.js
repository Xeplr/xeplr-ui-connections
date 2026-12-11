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
import { useCallback, useEffect, useRef, useState } from 'react'
import { raiseConfirm, raiseSnackbar } from '@xeplr/ui-utils'
import { useUrlState } from '@xeplr/ui-utils/src/url/useUrlState.js'
import { useConnectionForm } from './useConnectionForm.js'

export function useConnections({ api, urlKey = 'connection' }) {
  const [open, setOpen] = useUrlState(urlKey, { default: '' })
  // useUrlState gives a new setter as the query changes: the effect below must
  // not re-run for that (it resets the form), so it reads the latest from here.
  const setOpenRef = useRef(setOpen)
  setOpenRef.current = setOpen
  const [types, setTypes] = useState(null)
  const [list, setList] = useState(null)
  const [error, setError] = useState(null)
  const [testing, setTesting] = useState(null)   // the id being tested

  const load = useCallback(() => api.list().then((l) => { setList(l); setError(null) }).catch((e) => setError(e.message)), [api])
  useEffect(() => {
    const ctl = new AbortController()
    api.types({ signal: ctl.signal }).then(setTypes).catch((e) => { if (!ctl.signal.aborted) setError(e.message) })
    load()
    return () => ctl.abort()
  }, [api, load])

  const typeOf = useCallback((name) => (types || []).find((t) => t.name === name) || null, [types])

  // The form itself (useConnectionForm): a Save closes it and reads the list again.
  const close = useCallback(() => setOpenRef.current(''), [])
  const f = useConnectionForm({ api, onSaved: () => { close(); load() } })
  const { open: openForm, clear } = f

  // The URL decides what is open; the form follows it.
  useEffect(() => {
    if (!types) return undefined
    const ctl = new AbortController()
    if (!open || open === 'new') { clear(); return undefined }
    if (open.startsWith('new:')) {
      const t = typeOf(open.slice(4))
      openForm(t)
      if (!t) setError('"' + open.slice(4) + '" connections are not offered here.')
      return undefined
    }
    clear()
    api.get(open, { signal: ctl.signal }).then((saved) => {
      const t = typeOf(saved.connectionType)
      if (!t) { setError('"' + saved.typeLabel + '" connections are not offered here.'); return }
      openForm(t, saved)
    }).catch((e) => { if (!ctl.signal.aborted) { setError(e.message); setOpenRef.current('', { replace: true }) } })
    return () => ctl.abort()
  }, [open, types, typeOf, api, openForm, clear])

  const openAdd = useCallback(() => setOpen('new'), [setOpen])
  const pick = useCallback((typeName) => setOpen('new:' + typeName, { replace: true }), [setOpen])
  const openEdit = useCallback((c) => setOpen(c.id), [setOpen])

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
      if (f.form && f.form.id === c.id) close()
      load()
    } catch (err) {
      // 409: something still uses it — the server says what.
      raiseSnackbar(err.message, { design: 'error', duration: 12000 })
    }
  }, [api, f.form, close, load])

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
    picking: open === 'new', form: f.form, type: f.type, fields: f.fields, errors: f.errors, busy: f.busy, trying: f.trying, tried: f.tried, testing,
    openAdd, pick, openEdit, close, setLabel: f.setLabel, set: f.set, setFile: f.setFile, save: f.save, tryIt: f.tryIt, test, remove, copy, reload: load
  }
}
