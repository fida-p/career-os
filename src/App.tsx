import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react'
import './App.css'
import AuthGate from './AuthGate'
import QuickGuide from './QuickGuide'
import Settings from './Settings'
import Today from './today/Today'
import type { SupabaseClient } from '@supabase/supabase-js'

const Roadmaps = lazy(() => import('./roadmaps/Roadmaps'))

const Planner = lazy(() => import('./planner/Planner'))
const Learn = lazy(() => import('./learning/Learn'))
const Review = lazy(() => import('./learning/Review'))
const Courses = lazy(() => import('./courses/Courses'))

type Page = 'today' | 'settings' | 'plan' | 'learn' | 'review'
function readRoute() {
  const route = window.location.hash.slice(1)
  return route || 'today'
}


type Theme = 'light' | 'dark' | 'system'
type IconName = 'brand' | 'today' | 'plan' | 'learn' | 'review' | 'settings' | 'sun' | 'moon' | 'monitor'

const icons: Record<IconName, ReactNode> = {
  brand: <path stroke="none" fill="currentColor" d="M0 20 9 4h5L5 20Zm8 0 8-14 2.6 4.5-5.5 9.5Zm8 0 4-7 4 7Z"/>,
  today: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m5 5 2 2 4-4"/></>,
  plan: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 4h2m3 0h2m-7 3h2m3 0h2"/></>,
  learn: <path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15"/>,
  review: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5 9a8 8 0 0 1 13-4l2 2M19 15a8 8 0 0 1-13 4l-2-2"/></>,
  settings: <><circle cx="12" cy="12" r="3"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M5.6 18.4 7 17m10-10 1.4-1.4"/><circle cx="12" cy="12" r="7"/></>,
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

const destinations: { label: string; icon: Page }[] = [
  { label: 'Today', icon: 'today' },
  { label: 'Plan', icon: 'plan' },
  { label: 'Learn', icon: 'learn' },
  { label: 'Review', icon: 'review' },
  { label: 'Settings', icon: 'settings' },
]

function Brand() {
  return <div className="brand"><span className="brand-mark"><Icon name="brand" /></span><span className="brand-name">CareerOS</span></div>
}

function Navigation({ page, mobile = false }: { page: Page; mobile?: boolean }) {
  return <nav className={mobile ? 'mobile-nav' : 'workspace-nav'} aria-label={mobile ? 'Mobile workspace' : 'Workspace'}>
    {destinations.map(({ label, icon }) => (
      <a key={label} className={`nav-item${page === icon ? ' active' : ''}`} href={`#${icon}`} aria-current={page === icon ? 'page' : undefined}><Icon name={icon}/><span className="nav-name">{label}</span></a>
    ))}
  </nav>
}

function Sidebar({ page }: { page: Page }) {
  return <aside className="sidebar"><Brand/><div className="nav-label">Workspace</div><Navigation page={page}/><div className="sidebar-footer">Private workspace<span>CareerOS · v0.1</span></div></aside>
}

function ThemeControl({ theme, setTheme }: { theme: Theme; setTheme: (value: Theme) => void }) {
  return <label className="theme-control"><Icon name={theme === 'light' ? 'sun' : theme === 'dark' ? 'moon' : 'monitor'}/><span className="sr-only">Appearance</span><select value={theme} onChange={event => { const value = event.target.value; if (value === 'light' || value === 'dark' || value === 'system') setTheme(value) }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
}

function Workspace({ theme, setTheme, signOut, client, userId }: { theme: Theme; setTheme: (value: Theme) => void; signOut: () => void; client: SupabaseClient; userId: string }) {
  const [route, setRoute] = useState(readRoute)
  const page = destinations.find(d => d.icon === route.split('/')[0])?.icon ?? 'today'
  const roadmaps = route === 'plan/roadmaps'
  const courses = route.split('/')[1] === 'courses'
  const title = page === 'plan' ? 'Plan' : page === 'learn' ? 'Learn' : 'Review'
  useEffect(() => {
    const update = () => setRoute(readRoute())
    window.addEventListener('hashchange', update)
    return () => window.removeEventListener('hashchange', update)
  }, [])
  useEffect(() => {
    document.title = page[0].toUpperCase() + page.slice(1) + ' · CareerOS'
    document.querySelector('main')?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [route, page])
  const context = { client, userId, route }
  return <div className="app-shell">
    <a className="skip-link" href={`#${route}`} onClick={event => {
      event.preventDefault()
      document.querySelector('main')?.focus()
    }}>Skip to content</a>
    <Sidebar page={page}/>
    <div className="workspace">
      <header className="topbar">
        <div className="mobile-brand"><Brand/></div>
        <div className="breadcrumb"><span>Workspace</span><span aria-hidden="true">/</span><span>{page[0].toUpperCase() + page.slice(1)}</span></div>
        <div className="workspace-controls">
          <QuickGuide/>
          <ThemeControl theme={theme} setTheme={setTheme}/>
          <button type="button" className="button" onClick={signOut}>Sign out</button>
        </div>
      </header>
      <Suspense fallback={<main className="content" tabIndex={-1}><p role="status">Loading workspace…</p></main>}>
        {page === 'settings' ? <Settings {...context}/> : page === 'today' ? <Today {...context}/> :
          <main className="content" id={page} tabIndex={-1}>
            <header className="page-heading"><h1>{title}</h1>
              {page === 'plan' && <nav className="subnav" aria-label="Plan views">
                <a href="#plan" aria-current={!roadmaps ? 'page' : undefined}>Planner</a>
                <a href="#plan/roadmaps" aria-current={roadmaps ? 'page' : undefined}>Roadmaps</a>
              </nav>}
              {page === 'learn' && <nav className="subnav" aria-label="Learn views">
                <a href="#learn" aria-current={!courses ? 'page' : undefined}>Study</a>
                <a href="#learn/courses" aria-current={courses ? 'page' : undefined}>Courses</a>
              </nav>}
            </header>
            {page === 'plan' ? (roadmaps ? <Roadmaps {...context}/> : <Planner {...context}/>) :
              page === 'learn' ? (courses ? <Courses {...context}/> : <Learn key={route} {...context}/>) :
              <Review key={route} {...context}/>}
          </main>}
      </Suspense>
    </div>
    <Navigation page={page} mobile/>
  </div>
}

function App() {
  const { theme, setTheme } = useTheme()
  return <AuthGate brand={<Brand/>} appearance={<ThemeControl theme={theme} setTheme={setTheme}/>}>{(signOut, client, userId) => <Workspace key={userId} theme={theme} setTheme={setTheme} signOut={signOut} client={client} userId={userId}/>}</AuthGate>
}

export default App
