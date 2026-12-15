import { useEffect, useState, type ReactNode } from 'react'
import './App.css'
import AuthGate from './AuthGate'
import Settings from './Settings'
import type { SupabaseClient } from '@supabase/supabase-js'

type Page = 'today' | 'settings'

type Theme = 'light' | 'dark' | 'system'
type IconName = 'brand' | 'today' | 'plan' | 'learn' | 'review' | 'settings' | 'target' | 'plus' | 'arrow' | 'clock' | 'sun' | 'moon' | 'monitor'

const icons: Record<IconName, ReactNode> = {
  brand: <><path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="m3 12 9 4 9-4M3 17l9 4 9-4"/></>,
  today: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m5 5 2 2 4-4"/></>,
  plan: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 4h2m3 0h2m-7 3h2m3 0h2"/></>,
  learn: <path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15"/>,
  review: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5 9a8 8 0 0 1 13-4l2 2M19 15a8 8 0 0 1-13 4l-2-2"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17m10-10 1.4-1.4"/><circle cx="12" cy="12" r="7"/></>,
  target: <><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>,
  moon: <path d="M20 15.5A9 9 0 0 1 8.5 4 9 9 0 1 0 20 15.5Z"/>,
  monitor: <><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/></>,
}

function Icon({ name }: { name: IconName }) {
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>
}

const themeKey = 'careeros.theme'
function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(themeKey)
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system'
  } catch { return 'system' }
}

function useTheme() {
  const [theme, setTheme] = useState<Theme>(initialTheme)
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (query.matches ? 'dark' : 'light') : theme }
    apply()
    query.addEventListener('change', apply)
    try { localStorage.setItem(themeKey, theme) } catch { /* Theme still works for this session. */ }
    return () => query.removeEventListener('change', apply)
  }, [theme])
  return { theme, setTheme }
}

const destinations: { label: string; icon: IconName; available: boolean }[] = [
  { label: 'Today', icon: 'today', available: true },
  { label: 'Plan', icon: 'plan', available: false },
  { label: 'Learn', icon: 'learn', available: false },
  { label: 'Review', icon: 'review', available: false },
  { label: 'Settings', icon: 'settings', available: true },
]

function Brand() {
  return <div className="brand"><span className="brand-mark"><Icon name="brand" /></span><span className="brand-name">CareerOS</span></div>
}

function Navigation({ page, mobile = false }: { page: Page; mobile?: boolean }) {
  return <nav className={mobile ? 'mobile-nav' : 'workspace-nav'} aria-label={mobile ? 'Mobile workspace' : 'Workspace'}>
    {destinations.map(({ label, icon, available }) => available ? (
      <a key={label} className={`nav-item${page === label.toLowerCase() ? ' active' : ''}`} href={`#${label.toLowerCase()}`} aria-current={page === label.toLowerCase() ? 'page' : undefined}><Icon name={icon}/><span className="nav-name">{label}</span></a>
    ) : (
      <button key={label} type="button" className="nav-item unavailable" disabled aria-label={`${label} — not implemented`} title={`${label} — not implemented`}><Icon name={icon}/><span className="nav-name">{label}</span><span className="nav-soon">Later</span></button>
    ))}
  </nav>
}

function Sidebar({ page }: { page: Page }) {
  return <aside className="sidebar"><Brand/><div className="nav-label">Workspace</div><Navigation page={page}/><div className="sidebar-footer">Personal workspace<span>v0.1 · Development</span></div></aside>
}

function ThemeControl({ theme, setTheme }: { theme: Theme; setTheme: (value: Theme) => void }) {
  return <label className="theme-control"><Icon name={theme === 'light' ? 'sun' : theme === 'dark' ? 'moon' : 'monitor'}/><span className="sr-only">Appearance</span><select value={theme} onChange={event => { const value = event.target.value; if (value === 'light' || value === 'dark' || value === 'system') setTheme(value) }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
}

function Section({ id, title, children, className = '', meta }: { id: string; title: string; children: ReactNode; className?: string; meta?: string }) {
  return <section className={`section ${className}`} aria-labelledby={id}><header className="section-heading"><h2 id={id}>{title}</h2>{meta && <span className="meta">{meta}</span>}</header>{children}</section>
}

function EmptyState({ title, children }: { title: string; children: ReactNode }) {
  return <div className="empty-state"><h3>{title}</h3><p>{children}</p></div>
}

function StudyCapacity() {
  return <Section id="capacity-heading" title="Study capacity" className="panel capacity" meta="Today"><div className="capacity-value">—</div><p className="muted capacity-note">Availability not configured</p><dl className="metrics"><div><dt>Available</dt><dd>Not set</dd></div><div><dt>Planned</dt><dd>Not recorded</dd></div><div><dt>Actual</dt><dd>Not recorded</dd></div><div><dt>Unallocated</dt><dd>—</dd></div></dl><p className="panel-note">Availability setup is coming in the next step.</p></Section>
}

function Today() {
  const date = new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  return <main id="today" tabIndex={-1} className="content">
    <header className="page-heading"><div><h1>Today</h1><p>{date}</p></div><button className="button" type="button" disabled title="Task creation is not implemented"><Icon name="plus"/> Add task</button></header>
    <section className="next-action" aria-labelledby="next-heading"><div><div className="eyebrow"><Icon name="target"/> Up next</div><h2 id="next-heading">Your learning profile</h2><p>Manage your profile and goals. Roadmap planning will be added next.</p></div><a href="#settings" className="button primary" style={{ textDecoration: 'none' }}>Open settings <Icon name="arrow"/></a></section>
    <div className="dashboard">
      <Section id="plan-heading" title="Today's plan" className="plan"><EmptyState title="No tasks scheduled">Tasks will appear here when the planner is connected.</EmptyState></Section>
      <Section id="revisions-heading" title="Due revisions" className="revisions"><EmptyState title="No revision records">Scheduled reviews will appear after learning sessions can be recorded.</EmptyState></Section>
      <Section id="course-heading" title="Continue learning" className="panel continue"><div className="course-empty"><span className="course-icon"><Icon name="learn"/></span><div><h3>No active course</h3><p>Courses and learning activities will appear when the learning hub is connected.</p></div></div></Section>
      <StudyCapacity/>
      <Section id="deadlines-heading" title="Upcoming deadlines" className="deadlines"><EmptyState title="No deadlines recorded">Academic and learning commitments will appear here.</EmptyState></Section>
    </div>
    <footer className="development-note">Interface foundation · Learning records are not connected yet. Learning records are not cached locally; this browser retains the sign-in session and appearance preference.</footer>
  </main>
}

function Workspace({ theme, setTheme, signOut, client, userId }: { theme: Theme; setTheme: (value: Theme) => void; signOut: () => void; client: SupabaseClient; userId: string }) {
  const readPage = (): Page => window.location.hash === '#settings' ? 'settings' : 'today'
  const [page, setPage] = useState<Page>(readPage)
  useEffect(() => {
    const update = () => setPage(window.location.hash === '#settings' ? 'settings' : 'today')
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  return <div className="app-shell"><a className="skip-link" href={`#${page}`}>Skip to content</a><Sidebar page={page}/><div className="workspace"><header className="topbar"><div className="mobile-brand"><Brand/></div><div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><span>{page === 'settings' ? 'Settings' : 'Today'}</span></div><div className="workspace-controls"><ThemeControl theme={theme} setTheme={setTheme}/><button type="button" className="button" onClick={signOut}>Sign out</button></div></header>{page === 'settings' ? <Settings client={client} userId={userId}/> : <Today/>}</div><Navigation page={page} mobile/></div>
}

function App() {
  const { theme, setTheme } = useTheme()
  return <AuthGate brand={<Brand/>} appearance={<ThemeControl theme={theme} setTheme={setTheme}/>}>{(signOut, client, userId) => <Workspace key={userId} theme={theme} setTheme={setTheme} signOut={signOut} client={client} userId={userId}/>}</AuthGate>
}

export default App
