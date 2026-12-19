import { useEffect, useRef, useState } from 'react'
import { DndContext } from '@dnd-kit/core'
import { NoteWrites, type SaveState } from './api/noteWrites'
import { LoaderCircle, LockKeyhole, Plus } from 'lucide-react'
import type { Tag, createTagsApi } from './api/tags'
import type { Note, Point, createNotesApi } from './api/notes'
import { NoteEditor } from './NoteEditor'
import './notes.css'

// Look for a free slot using actual card heights, including wrapped text.
function nextSlot(board: HTMLElement): Point {
  const cards = Array.from(board.querySelectorAll<HTMLElement>('[data-card]'))
  const width = cards[0]?.offsetWidth ?? 348
  const columns = Math.max(1, Math.floor((board.clientWidth - 20) / (width + 20)))
  const slots = Array.from({length: columns}, (_, i) => {
    const x = 20 + i * (width + 20)
    const y = Math.max(20, ...cards.filter(c => c.offsetLeft < x + width + 16 && c.offsetLeft + c.offsetWidth + 16 > x)
      .map(c => c.offsetTop + c.offsetHeight + 20))
    return { x, y }
  })
  return slots.sort((a,b) => a.y - b.y)[0]
}

type Props = {
  api: ReturnType<typeof createNotesApi>; tagsApi: ReturnType<typeof createTagsApi>
  create: boolean; setCreate: (open: boolean) => void
}

export function Drafter({ api, tagsApi, create, setCreate }: Props) {
  const [notes, setNotes] = useState<Note[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [loading, setLoading] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [fresh, setFresh] = useState('')
  const [adding, setAdding] = useState(false)
  const [failed, setFailed] = useState(false)
  const [status, setStatus] = useState<Record<string, SaveState>>({})
  const queues = useRef(new Map<string,NoteWrites>())
  const board = useRef<HTMLDivElement>(null)
  function queue(id: string) {
    if (!queues.current.has(id)) {
      queues.current.set(id, new NoteWrites(api, id, state => setStatus(prev => ({...prev, [id]:state}))))
    }
    return queues.current.get(id)!
  }
  // Only move cards in the stack affected by a deliberate fold or unfold.
  function resizeStack(card: HTMLElement, oldHeight: number) {
    if (!board.current) return
    const below = Array.from(board.current.querySelectorAll<HTMLElement>('[data-card]'))
      .filter(el => el.offsetTop > card.offsetTop)
      .sort((a,b) => a.offsetTop - b.offsetTop)
    const changes = new Map<string, number>()
    const moved = [{ card, oldBottom: card.offsetTop + oldHeight, bottom: card.offsetTop + card.offsetHeight }]
    for (const el of below) {
      let y = el.offsetTop
      for (const anchor of moved) {
        if (el.offsetLeft >= anchor.card.offsetLeft + anchor.card.offsetWidth ||
            el.offsetLeft + el.offsetWidth <= anchor.card.offsetLeft) continue
        const gap = el.offsetTop - anchor.oldBottom
        if (anchor.bottom > anchor.oldBottom && gap >= 0) {
          y = Math.max(y, anchor.bottom + 20)
        } else if (gap >= 0 && gap <= 21 && Math.abs(el.offsetLeft - anchor.card.offsetLeft) < 4) {
          y = anchor.bottom + gap
        }
      }
      if (y === el.offsetTop) continue
      const id = el.dataset.card!
      changes.set(id, y)
      moved.push({card:el, oldBottom:el.offsetTop + el.offsetHeight, bottom:y + el.offsetHeight})
      queue(id).edit({y})
    }
    if (changes.size) setNotes(prev => prev.map(n => changes.has(n.id) ? {...n, y:changes.get(n.id)!} : n))
  }

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (Array.from(queues.current.values()).some(q => q.state !== 'Saved')) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])
  useEffect(() => {
    if (loading !== 'loading') return
    let live = true
    Promise.all([api.list(), tagsApi.list()]).then(([rows, labels]) => {
      if (live) { setNotes(rows); setTags(labels); setLoading('ready') }
    }).catch(() => { if (live) setLoading('failed') })
    return () => { live = false }
  }, [api, tagsApi, loading])

  useEffect(() => {
    if (!create || loading !== 'ready' || adding || !board.current) return
    setCreate(false)
    setAdding(true)
    setFailed(false)
    const point = nextSlot(board.current)
    api.create({...point, title:'', description:'', color:'#dfedfc', tag_ids:[], blocks:[]}).then(note => {
      setFresh(note.id)
      setNotes(prev => [...prev,note])
      requestAnimationFrame(() => board.current?.scrollTo({left:note.x-20, top:note.y-20, behavior:'smooth'}))
    }).catch(() => setFailed(true)).finally(() => setAdding(false))
  }, [create, loading, adding, api, setCreate])

  if (loading === 'loading') return <LoaderCircle aria-label="Loading notes" className="mx-auto mt-16 animate-spin"/>
  if (loading === 'failed') return <p role="alert" className="m-8">Couldn’t load Drafter. <button className="underline" onClick={() => setLoading('loading')}>Retry</button></p>
  return <section className="drafter">
    <div className="flex items-center justify-between gap-2 px-5 py-4">
      <h1 className="flex items-center gap-2 text-sm text-muted"><LockKeyhole/>Only you can see these notes</h1>
      <button disabled={adding} className="tag-primary" onClick={() => setCreate(true)}><Plus/>New note</button>
    </div>
    {failed && <p className="px-5 pb-3" role="alert">Couldn’t create a note. <button className="underline" onClick={() => setCreate(true)}>Retry</button></p>}
    <div className="board" ref={board}>
      {!notes.length && <div className="empty-board">
        <div aria-hidden className="note-stack"><span/><span/><span><CheckArt/></span></div>
        <h2 className="text-3xl tracking-tight">A blank slate</h2>
        <p className="max-w-xs text-muted">Add your first note, then drag it anywhere on the board.</p>
        <button disabled={adding} className="tag-primary mt-2" onClick={() => setCreate(true)}><Plus/>Add a note</button>
      </div>}
      <DndContext onDragStart={({active}) => {
        setNotes(prev => [...prev.filter(n => n.id !== active.id), ...prev.filter(n => n.id === active.id)])
      }} onDragEnd={({active, delta}) => {
        const note = notes.find(n => n.id === active.id)
        if (!note || (!delta.x && !delta.y)) return
        const position = {
          x: Math.max(0, Math.round(note.x + delta.x)), y: Math.max(0, Math.round(note.y + delta.y))
        }
        setNotes(prev => prev.map(n => n.id === note.id ? {...n, ...position} : n))
        queue(note.id).edit(position)
      }}>
        {notes.map(note => <NoteEditor key={note.id} note={note} tags={tags} fresh={note.id === fresh}
          resizeStack={resizeStack} writes={queue(note.id)} status={status[note.id] ?? 'Saved'} remove={async () => {
            await api.remove(note.id)
            queue(note.id).discard()
            queues.current.delete(note.id)
            setNotes(prev => prev.filter(n => n.id !== note.id))
          }}/>)}
      </DndContext>
    </div>
  </section>
}

function CheckArt() {
  return <svg width="66" height="60" viewBox="0 0 66 60" fill="none" stroke="#876723" strokeWidth="3" strokeLinecap="round" aria-hidden>
    <path d="M5 10l4 4 8-9M5 29l4 4 8-9M26 10h33M26 29h26M26 48h30"/>
    <rect x="5" y="43" width="10" height="10" rx="2"/>
  </svg>
}
