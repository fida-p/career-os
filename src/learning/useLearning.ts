import { useEffect, useRef, useState, type FormEvent } from 'react'
import { loadLearning, submit, type Context, type Records, type Action, type Payload } from './data'

export function useLearning({ client, userId, route }: Context) {
  const [attempt, setAttempt] = useState(0)
  const [message, setMessage] = useState('')
  const [response, setResponse] = useState<{ data: Records | null; attempt: number; route: string }>()
  useEffect(() => {
    const controller = new AbortController()
    void loadLearning({ client, userId, route }, controller.signal).then(data => {
      if (!controller.signal.aborted) setResponse({ data, attempt, route })
    }).catch(() => {
      if (!controller.signal.aborted) setResponse({ data: null, attempt, route })
    })
    return () => controller.abort()
  }, [client, userId, route, attempt])
  return {
    data: response?.route === route && response.attempt === attempt ? response.data : undefined, message,
    reload: (feedback = '') => { setMessage(feedback); setAttempt(n => n + 1) },
  }
}

export function useSave(context: Context, action: Action, saved: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<{ key: string; id: string } | null>(null)
  async function save(event: FormEvent<HTMLFormElement>, payload: Payload) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const key = JSON.stringify(payload)
      if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() }
      const issue = await submit(context.client, action, pending.current.id, payload)
      if (issue) setError(issue)
      else saved()
    } catch {
      setError('Save unconfirmed. Check your connection and retry here without changing the form.')
    } finally { setBusy(false) }
  }
  return { busy, error, save }
}
