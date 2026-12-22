import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Eye, EyeOff, LayoutDashboard, LoaderCircle, LockKeyhole, LogOut, Mail, Moon, PanelLeft, Sun, Tags, ChevronDown, DraftingCompass, StickyNote, ListTodo, List, ListChecks } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import './style.css'
import { account, client } from './client'
import { TagsPage } from './TagsPage'
import { createTagsApi } from './api/tags'

import { createNotesApi, type CardKind } from './api/notes'

const Drafter = lazy(() => import('./Drafter').then(m => ({ default: m.Drafter })))
const notesApi = client && createNotesApi(client)
const tagsApi = client && createTagsApi(client)

function Brand() {
  return <div className="flex items-center gap-2.5 text-[27px] font-bold tracking-[-1.3px]">
    <span aria-hidden="true" className="bridge-logo"/>LifeArch
  </div>
}

function Theme() {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'))
  const label = dark ? 'Switch to light mode' : 'Switch to dark mode'
  return <button className="icon rounded-full border border-line bg-surface" aria-label={label} title={label} onClick={() => {
    document.documentElement.classList.toggle('dark', !dark)
    localStorage.setItem('theme', dark ? 'light' : 'dark')
    setDark(!dark)
  }}>{dark ? <Sun/> : <Moon/>}</button>
}

function Login() {
  const [show, setShow] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!account || pending) return
    const fields = new FormData(event.currentTarget)
    sessionStorage.setItem('temporary', String(!fields.has('remember')))
    setPending(true)
    setError('')
    try {
      await account.signIn(String(fields.get('email')).trim(), String(fields.get('password')))
    } catch (e) {
      setError(e instanceof Error && e.message === 'Invalid login credentials'
        ? 'Check your email and password and try again.'
        : 'Couldn’t sign in. Check your connection and account, then try again.')
    } finally {
      setPending(false)
    }
  }
  return <main className="grid min-h-dvh md:grid-cols-2">
    <div className="blueprint relative">
      <div className="absolute top-6 left-6 md:top-10 md:left-[7%]"><Brand/></div>
    </div>
    <section className="flex items-center justify-center px-6 py-10 md:px-[12%] md:py-24">
      <div className="absolute top-6 right-6 md:top-9 md:right-10"><Theme/></div>
      <form className="w-full max-w-[400px]" onSubmit={submit}>
        <h1 className="text-[42px] leading-tight tracking-[-.045em] md:text-[50px]">Welcome back</h1>
        <p className="mt-2 text-muted">Sign in to your LifeArch account.</p>
        <label className="mt-9 block" htmlFor="email">Email address</label>
        <div className="field"><Mail/><input id="email" name="email" type="email" autoComplete="username" placeholder="you@example.com" required/></div>
        <label className="mt-6 block" htmlFor="password">Password</label>
        <div className="field"><LockKeyhole/><input id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Enter your password" required/>
          <button className="icon" type="button" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>{show ? <EyeOff/> : <Eye/>}</button>
        </div>
        <label className="mt-5 flex w-fit cursor-pointer items-center gap-2.5 font-normal"><input type="checkbox" name="remember" defaultChecked className="size-4 accent-accent"/>Keep me signed in</label>
        {(!account || error) && <p role="alert" className="mt-4 text-sm text-red-700 dark:text-red-300">{error || 'Configure Supabase and VITE_OWNER_ID in .env.local to sign in.'}</p>}
        <button disabled={!account || pending} className="mt-7 flex h-[52px] w-full items-center justify-center gap-3 rounded-xl bg-accent font-semibold text-page hover:brightness-110 disabled:opacity-60">
          {pending ? <>Signing in <LoaderCircle className="animate-spin"/></> : <>Sign in <ArrowRight/></>}
        </button>
      </form>
    </section>
  </main>
}

function Tools({ add }: { add: (kind: CardKind) => void }) {
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function dismiss(event: PointerEvent) {
      if (!menu.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [])
  return <div ref={menu} className="relative" onBlur={e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
  }} onKeyDown={e => {
    if (e.key === 'Escape') {
      e.stopPropagation()
      setOpen(false)
      menu.current?.querySelector('button')?.focus()
    }
  }}>
    <button className="flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 font-medium hover:bg-accent/10" aria-expanded={open}
      onClick={() => setOpen(!open)}>Quick tools <ChevronDown/></button>
    {open && <div className="absolute right-0 top-full z-30 mt-2 w-44 rounded-xl border border-line bg-surface p-1.5 shadow-lg">
      <button className="nav-link w-full" onClick={() => { setOpen(false); add('note') }}><StickyNote/>Note</button>
      <button className="nav-link w-full" onClick={() => { setOpen(false); add('task') }}><ListTodo/>Task</button>
      <button className="nav-link w-full" onClick={() => { setOpen(false); add('list') }}><List/>Lists</button>
      <button className="nav-link w-full" onClick={() => { setOpen(false); add('checklist') }}><ListChecks/>Checklists</button>
    </div>}
  </div>
}

function Dashboard({ email }: { email: string }) {
  const [open, setOpen] = useState(() => matchMedia('(min-width: 768px)').matches)
  const [page, setPage] = useState(location.hash)
  useEffect(() => {
    const navigate = () => {
      if (location.hash !== '#drafter') setNewCard(null)
      setPage(location.hash)
    }
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const [newCard, setNewCard] = useState<CardKind | null>(null)
  const drafter = page === '#drafter'
  const showingTags = page === '#tags'
  const [failed, setFailed] = useState(false)
  return <div className="flex min-h-dvh" onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}>
    {open && <>
      <button aria-label="Dismiss menu" className="fixed inset-0 z-10 bg-black/30 md:hidden" onClick={() => setOpen(false)}/>
      <aside id="menu" className="fixed inset-y-0 z-10 flex w-64 flex-col border-r border-line bg-surface p-6 md:sticky md:top-0 md:h-dvh md:shrink-0">
        <Brand/>
        <nav className="mt-10 space-y-1" onClick={() => {
          if (!matchMedia('(min-width: 768px)').matches) setOpen(false)
        }}>
          <a className="nav-link" href="#dashboard" aria-current={!showingTags && !drafter ? 'page' : undefined}><LayoutDashboard/>Dashboard</a>
          <a className="nav-link" href="#drafter" aria-current={drafter ? 'page' : undefined}><DraftingCompass/>Drafter</a>
          <a className="nav-link" href="#tags" aria-current={showingTags ? 'page' : undefined}><Tags/>Tags</a>
        </nav>
        <p className="mt-auto truncate border-t border-line pt-5 text-sm text-muted" title={email}>{email}</p>
        <button className="mt-4 flex items-center gap-3 hover:text-accent" onClick={() => account?.signOut().catch(() => setFailed(true))}><LogOut/>Sign out</button>
        {failed && <p role="alert">Sign-out failed. Please retry.</p>}
      </aside>
    </>}
    <main className="min-w-0 flex-1">
      <header className="flex items-center gap-2 border-b border-line p-3 sm:gap-4 sm:p-5">
        <button aria-label="Toggle sidebar" aria-expanded={open} className="icon rounded-lg" onClick={() => setOpen(!open)}><PanelLeft/></button>
        <div className="mr-auto text-lg font-semibold">{showingTags ? 'Tags' : drafter ? 'Drafter' : 'Dashboard'}</div>
        <Tools add={kind => { setNewCard(kind); location.hash = 'drafter' }}/>
        <Theme/>
      </header>
      {drafter && notesApi && tagsApi && <Suspense fallback={<LoaderCircle className="mx-auto mt-10 animate-spin"/>}><Drafter api={notesApi} tagsApi={tagsApi} create={newCard} setCreate={setNewCard}/></Suspense>}
      {showingTags && tagsApi && <TagsPage api={tagsApi}/>}
    </main>
  </div>
}

function App() {
  const [email, setEmail] = useState<string | null | undefined>(account ? undefined : null)
  useEffect(() => account?.subscribe(setEmail), [])
  if (email === undefined) return <LoaderCircle aria-label="Loading" className="fixed top-1/2 left-1/2 animate-spin"/>
  return email === null ? <Login/> : <Dashboard email={email}/>
}

createRoot(document.getElementById('root')!).render(<App/>)
