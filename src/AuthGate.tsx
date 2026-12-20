import Lookout from './Lookout'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabase'
import './AuthGate.css'

type Props = {
  brand: ReactNode
  appearance: ReactNode
  children: (signOut: () => void, client: SupabaseClient, userId: string) => ReactNode
}
type Access = { key: string; state: 'allowed' | 'denied' | 'error' }

// A successful RLS-protected profile read proves owner access. A first-time
// owner may create a blank profile; a non-owner cannot. Never overwrite one.
async function checkOwner(client: SupabaseClient, id: string, signal: AbortSignal): Promise<Access['state']> {
  const read = () => client.from('profiles').select('user_id').eq('user_id', id).abortSignal(signal).maybeSingle()
  const first = await read()
  if (first.error) return first.error.code === '42501' ? 'denied' : 'error'
  if (first.data?.user_id === id) return 'allowed'
  const inserted = await client.from('profiles').upsert({ user_id: id }, { onConflict: 'user_id', ignoreDuplicates: true }).abortSignal(signal)
  if (inserted.error) return inserted.error.code === '42501' ? 'denied' : 'error'
  const verified = await read()
  if (verified.error) return verified.error.code === '42501' ? 'denied' : 'error'
  return verified.data?.user_id === id ? 'allowed' : 'denied'
}

function AuthFrame({ brand, appearance, children }: { brand: ReactNode; appearance: ReactNode; children: ReactNode }) {
  return <div className="auth-shell">
    <header className="auth-header">{brand}{appearance}</header>
    <main className="auth-main"><section className="auth-card" aria-labelledby="auth-heading">{children}</section></main>
    <footer className="auth-footer">Private personal workspace · CareerOS</footer>
  </div>
}

function Login({ client }: { client: SupabaseClient }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true); setError('')
    try {
      const result = await client.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error || !result.data.session) setError('Unable to sign in. Check your credentials and connection, then try again.')
    } catch { setError('Unable to connect. Please try again.') }
    finally { setPassword(''); setBusy(false) }
  }
  return <>
    <div className="auth-landscape"><Lookout/></div>
    <p className="auth-kicker">Owner access</p>
    <h1 id="auth-heading">Sign in to CareerOS</h1>
    <p className="auth-description">Your personal learning and career workspace.</p>
    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      <label htmlFor="owner-email">Email address</label>
      <input id="owner-email" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
      <label htmlFor="owner-password">Password</label>
      <div className="auth-password"><input id="owner-password" type={visible ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} disabled={busy} /><button type="button" className="auth-toggle" onClick={() => setVisible(v => !v)} aria-pressed={visible} disabled={busy}>{visible ? 'Hide' : 'Show'}</button></div>
      {error && <p className="auth-error" role="alert">{error}</p>}
      <button className="button primary auth-submit" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
    </form>
    <p className="auth-note">Registration is closed. Access is limited to the authorized owner. Sign out on shared devices.</p>
  </>
}

function ConnectedGate({ client, brand, appearance, children }: Props & { client: SupabaseClient }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [access, setAccess] = useState<Access | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [signingOut, setSigningOut] = useState(false)
  const [logoutError, setLogoutError] = useState(false)

  useEffect(() => {
    // Keep auth callbacks synchronous; perform API work in a separate effect.
    const { data } = client.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'SIGNED_OUT') { setAccess(null); setLogoutError(false) }
      setSession(nextSession)
    })
    return () => data.subscription.unsubscribe()
  }, [client])

  const userId = session?.user.id
  // Revalidate on token refresh or a new session. Never use a previous user's result.
  const key = session ? `${session.access_token}:${attempt}` : null
  useEffect(() => {
    if (!userId || !key) return
    const controller = new AbortController()
    let active = true
    const timer = window.setTimeout(() => {
      if (active) { active = false; controller.abort(); setAccess({ key, state: 'error' }) }
    }, 20000)
    void checkOwner(client, userId, controller.signal).then(state => {
      if (active) setAccess({ key, state })
    }).catch(() => { if (active) setAccess({ key, state: 'error' }) }).finally(() => window.clearTimeout(timer))
    return () => { active = false; window.clearTimeout(timer); controller.abort() }
  }, [client, key, userId])

  async function signOut() {
    setSigningOut(true); setLogoutError(false)
    try {
      const result = await client.auth.signOut({ scope: 'local' })
      if (result.error) setLogoutError(true)
      else { setSession(null); setAccess(null) }
    } catch { setLogoutError(true) }
    finally { setSigningOut(false) }
  }
  const current = access?.key === key ? access?.state : undefined
  if (session && current === 'allowed' && !signingOut && !logoutError) return children(() => { void signOut() }, client, session.user.id)
  let content: ReactNode
  if (signingOut) content = <><h1 id="auth-heading">Signing out</h1><p role="status">Closing your session…</p></>
  else if (logoutError) content = <><h1 id="auth-heading">Sign-out incomplete</h1><p role="alert">Your session could not be closed. The workspace is locked. Retry before leaving a shared device.</p><button className="button auth-submit" onClick={() => { void signOut() }}>Retry sign out</button></>
  else if (session === undefined || (session && !current)) content = <><h1 id="auth-heading">Checking access</h1><p role="status">Verifying your private workspace…</p></>
  else if (!session) content = <Login client={client}/>
  else content = <><h1 id="auth-heading">{current === 'denied' ? 'Access not authorized' : 'Unable to verify access'}</h1><p role="alert">{current === 'denied' ? 'This account does not have owner access to CareerOS.' : 'The workspace is locked until we can verify your access. Check your connection and retry.'}</p><div className="auth-actions">{current !== 'denied' && <button className="button primary" onClick={() => setAttempt(n => n + 1)}>Retry</button>}<button className="button" onClick={() => { void signOut() }}>Sign out</button></div></>
  return <AuthFrame brand={brand} appearance={appearance}>{content}</AuthFrame>
}

export default function AuthGate(props: Props) {
  if (!supabase) return <AuthFrame brand={props.brand} appearance={props.appearance}><h1 id="auth-heading">Connection not configured</h1><p role="alert">Set the project URL and publishable key in .env.local, then restart the development server. Secret keys are not supported.</p></AuthFrame>
  return <ConnectedGate client={supabase} {...props}/>
}
