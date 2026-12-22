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

const Lifecycle = lazy(() => import('./advanced/Lifecycle'))
const Mentor = lazy(() => import('./advanced/Mentor'))
const AdvancedWorkspace = lazy(() => import('./advanced/AdvancedWorkspace'))
const ProgressWorkspace = lazy(() => import('./progress/ProgressWorkspace'))

type Page = 'today' | 'settings' | 'plan' | 'learn' | 'review' | 'build' | 'career' | 'insights' | 'mentor' | 'more'
function readRoute() {
  const route = window.location.hash.slice(1)
  return route || 'today'
}


type Theme = 'light' | 'dark' | 'system'
type IconName = 'brand' | Page | 'sun' | 'moon' | 'monitor'

const icons: Record<IconName, ReactNode> = {
  brand: <path stroke="none" fill="currentColor" d="M0 20 9 4h5L5 20Zm8 0 8-14 2.6 4.5-5.5 9.5Zm8 0 4-7 4 7Z"/>,
  today: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m5 5 2 2 4-4"/></>,
  plan: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-12 4h2m3 0h2m-7 3h2m3 0h2"/></>,
  learn: <path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1v15"/>,
  review: <><path d="M20 7v5h-5M4 17v-5h5"/><path d="M5 9a8 8 0 0 1 13-4l2 2M19 15a8 8 0 0 1-13 4l-2-2"/></>,
  build: <><rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18m-11 0v3h4v-3"/></>,
  career: <><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h5"/></>,
  insights: <><path d="M3 3v18h18M7 16v-4m5 4V8m5 8V5"/></>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  mentor: <><path d="M4 5h16v11H9l-5 4V5Z"/><path d="M8 9h8m-8 3h5"/></>,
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
  { label: 'Insights', icon: 'insights' },
  { label: 'Build', icon: 'build' },
  { label: 'Career', icon: 'career' },
  { label: 'Mentor', icon: 'mentor' },
  { label: 'Settings', icon: 'settings' },
]

function Brand() {
  return <div className="brand"><span className="brand-mark"><Icon name="brand" /></span><span className="brand-name">CareerOS</span></div>
}

function Navigation({ page, mobile = false }: { page: Page; mobile?: boolean }) {
  const links = mobile ? [...destinations.slice(0,4), { label:'More', icon:'more' as const }] : destinations
  const selected = mobile && !destinations.slice(0,4).some(d => d.icon===page) ? 'more' : page
  return <nav className={mobile ? 'mobile-nav' : 'workspace-nav'} aria-label={mobile ? 'Mobile workspace' : 'Workspace'}>
    {links.map(({ label, icon }) => (
      <a key={label} className={`nav-item${selected === icon ? ' active' : ''}`} href={`#${icon}`} aria-current={selected === icon ? 'page' : undefined}><Icon name={icon}/><span className="nav-name">{label}</span></a>
    ))}
  </nav>
}

function Sidebar({ page }: { page: Page }) {
  return <aside className="sidebar"><Brand/><div className="nav-label">Workspace</div><Navigation page={page}/><div className="sidebar-footer">Private workspace<span>CareerOS</span></div></aside>
}

function ThemeControl({ theme, setTheme }: { theme: Theme; setTheme: (value: Theme) => void }) {
  return <label className="theme-control"><Icon name={theme === 'light' ? 'sun' : theme === 'dark' ? 'moon' : 'monitor'}/><span className="sr-only">Appearance</span><select value={theme} onChange={event => { const value = event.target.value; if (value === 'light' || value === 'dark' || value === 'system') setTheme(value) }}><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label>
}

function Workspace({ theme, setTheme, signOut, client, userId }: { theme: Theme; setTheme: (value: Theme) => void; signOut: () => void; client: SupabaseClient; userId: string }) {
  const [route, setRoute] = useState(readRoute)
  const page = route === 'more' ? 'more' : destinations.find(d => d.icon === route.split('/')[0])?.icon ?? 'today'
  const roadmaps = route === 'plan/roadmaps'
  const courses = route.split('/')[1] === 'courses'
  const advanced = ['career/readiness','build/evidence','learn/credentials','career/growth'].includes(route)
  const title = page[0].toUpperCase() + page.slice(1)
  const practice = ['review/assessments','review/competency','review/mistakes','review/practice','review/lifecycle'].includes(route)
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
                <a href="#learn" aria-current={!courses && !advanced ? 'page' : undefined}>Study</a>
                <a href="#learn/courses" aria-current={courses ? 'page' : undefined}>Courses</a><a href="#learn/credentials" aria-current={route==='learn/credentials'?'page':undefined}>Credentials</a>
              </nav>}
              {page === 'review' && <nav className="subnav" aria-label="Review views">
                <a href="#review" aria-current={!practice ? 'page' : undefined}>Revision</a>
                <a href="#review/assessments" aria-current={route==='review/assessments'?'page':undefined}>Assessments</a>
                <a href="#review/competency" aria-current={route==='review/competency'?'page':undefined}>Competency</a>
                <a href="#review/mistakes" aria-current={route==='review/mistakes'?'page':undefined}>Mistakes</a><a href="#review/practice" aria-current={route==='review/practice'?'page':undefined}>Practice lab</a><a href="#review/lifecycle" aria-current={route==='review/lifecycle'?'page':undefined}>Lifecycle</a>
              </nav>}
              {page === 'build' && <nav className="subnav" aria-label="Build views"><a href="#build" aria-current={route==='build'?'page':undefined}>Projects</a><a href="#build/evidence" aria-current={route==='build/evidence'?'page':undefined}>Evidence & portfolio</a></nav>}
              {page === 'career' && <nav className="subnav" aria-label="Career views"><a href="#career" aria-current={route==='career'?'page':undefined}>Applications</a><a href="#career/interviews" aria-current={route==='career/interviews'?'page':undefined}>Interviews</a><a href="#career/readiness" aria-current={route==='career/readiness'?'page':undefined}>Readiness</a><a href="#career/growth" aria-current={route==='career/growth'?'page':undefined}>Growth</a></nav>}
            </header>
            {route==='review/lifecycle' ? <Lifecycle key={route} {...context}/> : page==='mentor' ? <Mentor key={route} {...context}/> : advanced ? <AdvancedWorkspace key={route} {...context}/> : page === 'plan' ? (roadmaps ? <Roadmaps {...context}/> : <Planner {...context}/>) :
              page === 'learn' ? (courses ? <Courses {...context}/> : <Learn key={route} {...context}/>) :
              page === 'review' && !practice ? <Review key={route} {...context}/> :
              page === 'more' ? <nav className="more-menu panel" aria-label="Other workspace views">{destinations.slice(4).map(d=><a className="nav-item" key={d.icon} href={'#'+d.icon}><Icon name={d.icon}/>{d.label}</a>)}</nav> :
              <ProgressWorkspace key={route} {...context}/>}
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
