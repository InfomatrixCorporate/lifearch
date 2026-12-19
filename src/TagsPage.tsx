import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import {
  Baby, Banknote, BookOpen, BriefcaseBusiness, Car, ChartPie, Check, Coffee, Dumbbell,
  Flower2, Gift, GraduationCap, Heart, HeartPulse, House, Landmark, Layers, LayoutGrid,
  Leaf, Lightbulb, List, LoaderCircle, Music, PawPrint, Pencil, Plane, Plus, ReceiptText,
  Search, ShoppingBag, Sparkles, Star, Sun, Target, Trash2, Trees, UserRound, UsersRound,
  Utensils, Wallet, X, Zap, Camera, Bike, type LucideIcon
} from 'lucide-react'
import type { Tag, createTagsApi } from './api/tags'
import './tags.css'

type Api = ReturnType<typeof createTagsApi>
const icons: Record<string, LucideIcon> = {
  Wallet, Baby, UserRound, HeartPulse, BriefcaseBusiness, ReceiptText, ChartPie, UsersRound,
  House, Plane, BookOpen, Coffee, Dumbbell, PawPrint, ShoppingBag, Leaf, Music, Target,
  Gift, Heart, GraduationCap, Banknote, Star, Bike, Camera, Trees, Car, Lightbulb,
  Flower2, Sun, Sparkles, Landmark, Layers, Utensils, Zap
}
const colors: Record<string, string> = {
  '#dc4963': 'Rose', '#d23c36': 'Red', '#e36630': 'Tangerine', '#e48b16': 'Amber',
  '#d3a314': 'Gold', '#85a52c': 'Lime', '#399644': 'Green', '#15936d': 'Emerald',
  '#13847f': 'Teal', '#0896a6': 'Cyan', '#168cc9': 'Sky', '#3678db': 'Blue',
  '#5059cd': 'Indigo', '#8758d6': 'Violet', '#aa48be': 'Orchid', '#cf4a99': 'Pink',
  '#a33458': 'Berry', '#96654b': 'Copper', '#68778f': 'Slate', '#394454': 'Graphite'
}
const colorStyle = (color: string) => ({ '--tag': color } as CSSProperties)
const iconLabel = (name: string) => name.replace(/([a-z])([A-Z])/g, '$1 $2')
export function TagSymbol({ name }: { name: string | null }) {
  const Icon = name && icons[name]
  return Icon ? <Icon aria-hidden/> : <span className="tag-dot"/>
}

function TagEditor({ tag, tags, api, close, saved, removed }: {
  tag: Tag | null; tags: Tag[]; api: Api; close: () => void
  saved: (tag: Tag) => void; removed: (id: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const unused = Object.keys(icons).filter(key => !tags.some(t => t.icon === key))
  const [name, setName] = useState(tag?.name ?? '')
  const [color, setColor] = useState(tag?.color ?? Object.keys(colors).find(c => !tags.some(t => t.color === c)) ?? '#15936d')
  const [icon, setIcon] = useState<string | null>(tag?.icon ?? null)
  const [all, setAll] = useState(!!tag || !unused.length)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const duplicate = tags.some(t => t.id !== tag?.id && t.name.toLowerCase() === name.trim().toLowerCase())
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy || (!confirm && (!name.trim() || duplicate))) return
    setBusy(true)
    setError('')
    try {
      if (confirm && tag) {
        await api.remove(tag.id)
        removed(tag.id)
      } else {
        saved(await api.save({ name: name.trim(), color, icon }, tag?.id))
      }
    } catch (err) {
      setError((err as {code?: string}).code === '23505' ? 'This name is already taken.' : 'Couldn’t save this change. Please try again.')
      setBusy(false)
    }
  }
  return <dialog ref={dialog} aria-labelledby="tag-title" className="tag-dialog"
    onCancel={e => { e.preventDefault(); if (!busy) close() }}
    onKeyDown={e => e.stopPropagation()}>
    <form onSubmit={submit} style={colorStyle(color)}>
      <div className="flex items-center justify-between">
        <h2 id="tag-title" className="text-2xl font-semibold tracking-tight">{confirm ? 'Delete tag?' : tag ? 'Edit tag' : 'New tag'}</h2>
        <button type="button" className="icon rounded-full" disabled={busy} aria-label="Close" onClick={close}><X/></button>
      </div>
      {confirm ? <p className="my-6 break-words">Delete “{tag?.name}”? This can’t be undone.</p> : <>
        <div className="my-3 flex justify-center rounded-xl bg-page p-3">
          <span className="tag-preview"><TagSymbol name={icon}/><span className="truncate">{name.trim() || 'Tag name'}</span></span>
        </div>
        <label htmlFor="tag-name">Name</label>
        <div className="field"><input autoFocus id="tag-name" placeholder="e.g. Travel" maxLength={50} required value={name}
          onChange={e => { setName(e.target.value); setError('') }}/></div>
        {duplicate && <p role="alert" className="mt-2 text-sm">You already have a tag with this name.</p>}
        <fieldset className="mt-3">
          <legend className="mb-2 w-full font-semibold">Color <span className="float-right text-sm font-normal text-muted">{colors[color]}</span></legend>
          <div className="grid grid-cols-10 gap-y-1">
            {Object.entries(colors).map(([hex, label]) => <button type="button" key={hex} aria-label={label} title={label}
              aria-pressed={color === hex} className="swatch" onClick={() => setColor(hex)}>
              <span style={{ backgroundColor: hex }}>{color === hex && <Check/>}</span>
            </button>)}
          </div>
        </fieldset>
        <div className="mt-3 mb-2 flex items-center justify-between">
          <span className="font-semibold">Icon <span className="text-sm font-normal text-muted">(optional)</span></span>
          <button type="button" className="text-sm font-semibold text-accent hover:underline" onClick={() => setIcon(null)}>No icon</button>
        </div>
        <div className="icon-options" role="group" aria-label="Icon palette">
          {(all ? Object.keys(icons) : unused.slice(0, 10)).map(key => <button type="button" key={key}
            title={iconLabel(key)} aria-label={iconLabel(key)} aria-pressed={icon === key}
            onClick={() => setIcon(icon === key ? null : key)}><TagSymbol name={key}/></button>)}
        </div>
        {!all && <button type="button" className="mt-3 text-sm font-semibold text-accent hover:underline" onClick={() => setAll(true)}>Show all icons</button>}
      </>}
      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error}</p>}
      <div className="mt-4 flex items-center gap-3 border-t border-line pt-3">
        {tag && !confirm && <button type="button" aria-label="Delete tag" title="Delete tag" className="icon rounded-lg text-red-600 dark:text-red-300"
          disabled={busy} onClick={() => { setConfirm(true); setError('') }}><Trash2/></button>}
        <button className="ml-auto rounded-lg px-3 py-2 font-medium hover:bg-page" type="button" disabled={busy}
          onClick={() => confirm ? setConfirm(false) : close()}>Cancel</button>
        <button className="tag-primary" disabled={busy || (!confirm && (!name.trim() || duplicate))}
          style={confirm ? {background:'#bc3046',color:'white'} : undefined}>
          {busy ? <LoaderCircle className="animate-spin"/> : confirm ? 'Delete' : tag ? 'Save changes' : 'Create tag'}
        </button>
      </div>
    </form>
  </dialog>
}

export function TagsPage({ api }: { api: Api }) {
  const [tags, setTags] = useState<Tag[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [query, setQuery] = useState('')
  const [list, setList] = useState(localStorage.getItem('tags-view') === 'list')
  const [editing, setEditing] = useState<Tag | null | undefined>()
  useEffect(() => {
    if (state !== 'loading') return
    let active = true
    api.list().then(rows => {
      if (active) { setTags(rows); setState('ready') }
    }).catch(() => { if (active) setState('error') })
    return () => { active = false }
  }, [api, state])
  const shown = tags.filter(t => t.name.toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="tag-page">
    <div className="flex items-center justify-between gap-3">
      <h1 className="flex items-center gap-3 text-[32px] font-semibold tracking-[-.04em] sm:text-[38px]">My tags
        {state === 'ready' && <span className="rounded-full bg-accent/10 px-3 py-1 text-sm tracking-normal text-accent">{tags.length}</span>}
      </h1>
      <button className="tag-primary" disabled={state !== 'ready'} onClick={() => setEditing(null)}><Plus/>New tag</button>
    </div>
    {state === 'loading' ? <LoaderCircle aria-label="Loading tags" className="mx-auto mt-16 animate-spin"/> :
      state === 'error' ? <p role="alert" className="mt-10">Couldn’t load tags. <button className="underline" onClick={() => setState('loading')}>Retry</button></p> : <>
      <div className="my-6 flex items-center justify-between gap-3">
        <div className="field mt-0 h-11 min-w-0 flex-1 sm:max-w-xs"><Search/>
          <input type="search" aria-label="Search tags" placeholder="Search tags" value={query} onChange={e => setQuery(e.target.value)}/>
        </div>
        <div className="flex rounded-xl border border-line bg-surface p-1">
          {[LayoutGrid, List].map((Icon, i) => <button key={i} aria-label={i ? 'List view' : 'Grid view'} aria-pressed={list === !!i}
            className="grid size-9 place-items-center rounded-lg text-muted aria-pressed:bg-accent/10 aria-pressed:text-accent"
            onClick={() => { setList(!!i); localStorage.setItem('tags-view', i ? 'list' : 'grid') }}><Icon/></button>)}
        </div>
      </div>
      <div className={list ? 'tag-list' : 'tag-grid'}>
        {shown.map(tag => <button key={tag.id} className="tag-card" aria-label={'Edit ' + tag.name} style={colorStyle(tag.color)} onClick={() => setEditing(tag)}>
          <span className="tag-symbol"><TagSymbol name={tag.icon}/></span>
          <strong className="min-w-0 truncate text-left font-semibold" title={tag.name}>{tag.name}</strong>
          <span className="tag-color"><span className="tag-dot"/>{colors[tag.color] ?? tag.color}</span>
          <Pencil aria-hidden/>
        </button>)}
      </div>
      {!shown.length && <p className="mt-14 text-center text-muted">{tags.length ? 'No matching tags.' : 'Create your first tag to get started.'}</p>}
    </>}
    {editing !== undefined && <TagEditor tag={editing} tags={tags} api={api} close={() => setEditing(undefined)}
      saved={tag => {
        setTags(prev => editing ? prev.map(t => t.id === tag.id ? tag : t) : [...prev, tag])
        setQuery('')
        setEditing(undefined)
      }}
      removed={id => { setTags(prev => prev.filter(t => t.id !== id)); setEditing(undefined) }}/>}
  </section>
}
