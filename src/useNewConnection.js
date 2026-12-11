// ADD ONE CONNECTION, FROM SOMEWHERE ELSE — the controller. No JSX, no URL.
//
// For a host that needs a connection while someone is filling in its own form
// ("＋ New webhook" beside a "Post to" box): the same form as the Connections
// page, of one type, with some values already chosen, and the saved
// connection handed back so the host can pick it.
//
//   api        createConnectionsApi()
//   type       the type's name ('slack')
//   values     optional: values chosen already ({ postsWith: 'webhook' })
//   onSaved    (saved) after it is added
//   onCancel   () Cancel
// → useConnectionForm's { form, type, fields, … } + { loading, error, close }
import { useEffect, useState } from 'react'
import { useConnectionForm } from './useConnectionForm.js'

export function useNewConnection({ api, type: typeName, values, onSaved, onCancel }) {
  const [error, setError] = useState(null)
  const [ready, setReady] = useState(false)
  const f = useConnectionForm({ api, onSaved: (saved) => { if (onSaved) onSaved(saved) } })
  const { open } = f
  const given = JSON.stringify(values || {})

  useEffect(() => {
    const ctl = new AbortController()
    setReady(false); setError(null)
    api.types({ signal: ctl.signal }).then((types) => {
      const t = (types || []).find((x) => x.name === typeName)
      if (!t) { setError('"' + typeName + '" connections are not offered here.'); return }
      open(t, null, JSON.parse(given))
      setReady(true)
    }).catch((e) => { if (!ctl.signal.aborted) setError(e.message) })
    return () => ctl.abort()
  }, [api, typeName, given, open])

  return { ...f, loading: !ready && !error, error, close: onCancel || (() => {}) }
}
