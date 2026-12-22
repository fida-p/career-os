import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Context } from '../learning/data.ts'
import { saveEntry, type Payload } from './data.ts'

import type { Field } from './fields.ts'

export function EntryForm({ context, target, fields, title, submitLabel='Save record', rpc=false, map, saved }: {
  context: Context; target: string; fields: Field[]; title: string; submitLabel?: string; rpc?: boolean;
  map?: (values: Record<string,string|null>) => Payload; saved: () => void
}) {
  const request = useRef<{id:string; fingerprint:string} | null>(null)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const values = Object.fromEntries(fields.map(f => [f.key,String(data.get(f.key) ?? '').trim() || null]))
    if (fields.some(f => !f.optional && !values[f.key])) { setMessage('Complete every required field.'); return }
    const payload = map ? map(values) : values
    const fingerprint = JSON.stringify(payload)
    if (request.current && request.current.fingerprint !== fingerprint) {
      setMessage('A previous save was not confirmed. Restore the original values and retry, or reload to check history.'); return
    }
    request.current ??= {id:crypto.randomUUID(),fingerprint}
    setBusy(true); setMessage('')
    try {
      await saveEntry(context,target,request.current.id,payload,rpc)
      request.current = null
      form.reset(); setMessage('Saved.'); saved()
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Save unconfirmed.') }
    finally { setBusy(false) }
  }
  return <details className="progress-entry"><summary>{title}</summary>
    <form onSubmit={submit} className="progress-form">
      <fieldset disabled={busy}>
      {fields.map(f => <label key={f.key}>{f.label}{f.optional && <span className="muted"> (optional)</span>}
        {f.type==='textarea' ? <textarea name={f.key} required={!f.optional} maxLength={f.max} rows={3} defaultValue={f.initial}/> :
          f.type==='select' ? <select name={f.key} required={!f.optional} defaultValue={f.initial ?? ''}><option value="">{f.optional?'None':'Choose…'}</option>{f.options?.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select> :
          <input type={f.type ?? 'text'} name={f.key} required={!f.optional} maxLength={f.max} defaultValue={f.initial}/>}
      </label>)}
      <button className="button primary" type="submit">{busy?'Saving…':submitLabel}</button>
      </fieldset>
      <p role="status" className="meta">{message}</p>
    </form>
  </details>
}
