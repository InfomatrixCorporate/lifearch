import { createPortal } from 'react-dom'
import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties } from 'react'
import { DndContext, useDraggable, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, ChevronsUp, ChevronsDown, GripVertical, FilePlus2, Palette, Tags, Trash2, X } from 'lucide-react'
import { TagSymbol } from './TagsPage'
import type { Tag } from './api/tags'
import type { NoteWrites, SaveState } from './api/noteWrites'
import type { Block, Note } from './api/notes'

const papers = {
  Butter: '#fff0b9', Peach: '#ffdfc5', Blush: '#ffdce1', Lilac: '#eadffd',
  Periwinkle: '#dce4ff', Sky: '#dfedfc', Aqua: '#cff3ef', Mint: '#d7f1d9',
  Sage: '#e6edcc', Linen: '#f1e9de'
}
export const paperStyle = (color: string) => ({ '--paper': color } as CSSProperties)
export function created(date: string) {
  return new Date(date).toLocaleDateString('en-GB', { month: 'short', day: '2-digit', year: 'numeric' })
}
export function TagChip({ tag }: { tag: Tag }) {
  return <span className="note-chip" style={{ '--chip': tag.color } as CSSProperties}>
    <TagSymbol name={tag.icon}/><span className="truncate">{tag.name}</span>
  </span>
}

function BlockRow({ block, change, remove, next, placeholder }: {
  placeholder: boolean
  block: Block; change: (patch: Partial<Block>) => void; remove: () => void; next: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id, disabled: placeholder })
  return <div ref={setNodeRef} className="note-row" data-empty={placeholder} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 1 : 0 }}>
    <button type="button" className="handle" {...attributes} {...listeners} aria-label={'Move ' + (block.text || 'item')}><GripVertical/></button>
    {block.type === 'check' && <input type="checkbox" disabled={placeholder} aria-label={'Complete ' + block.text} checked={block.done} onChange={e => change({done:e.target.checked})}/>}
    <textarea id={'block-' + block.id} className={block.done ? 'line-through opacity-60' : ''} rows={1}
      placeholder={block.type === 'check' ? 'Type to add check item' : 'Type to add inline text'} value={block.text}
      onChange={e => change({ text: e.target.value })}
      onKeyDown={e => {
        if (block.type === 'check' && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
          e.preventDefault()
          if (block.text.trim()) next()
        }
      }}/>
    <button type="button" aria-label="Remove item" className="remove-row" onClick={remove}><X/></button>
  </div>
}

function emptyBlock(type: Block['type']): Block {
  return { id: crypto.randomUUID(), type, text: '', done: false }
}

function entryRows() {
  return [emptyBlock('check'), emptyBlock('text')]
}

type Props = {
  note: Note; tags: Tag[]; fresh: boolean; writes: NoteWrites; status: SaveState
  resizeStack: (card: HTMLElement, oldHeight: number) => void
  remove: () => Promise<void>
}

export function NoteEditor({ note, tags, fresh, writes, status, resizeStack, remove }: Props) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: note.id })
  const [folded, setFolded] = useState(note.collapsed)
  const [peek, setPeek] = useState<CSSProperties | null>(null)
  const previousHeight = useRef<number | null>(null)
  const expandButton = useRef<HTMLButtonElement>(null)
  const foldButton = useRef<HTMLButtonElement>(null)
  function toggleFold(button: HTMLButtonElement) {
    previousHeight.current = button.closest('article')!.offsetHeight
    setPeek(null)
    setPanel(null)
    setFolded(!folded)
    writes.edit({collapsed: !folded})
  }
  useLayoutEffect(() => {
    if (previousHeight.current === null) return
    const button = folded ? expandButton.current : foldButton.current
    if (button) {
      resizeStack(button.closest('article')!, previousHeight.current)
      if (folded) button.focus({preventScroll:true})
      else titleRef.current?.focus({preventScroll:true})
    }
    previousHeight.current = null
  }, [folded])
  function glimpse(button: HTMLButtonElement) {
    const rect = button.closest('article')!.getBoundingClientRect()
    const above = rect.top > window.innerHeight - rect.bottom
    const space = above ? rect.top : window.innerHeight - rect.bottom
    setPeek({
      width: rect.width, left: Math.max(6, Math.min(rect.left, window.innerWidth - rect.width - 6)),
      maxHeight: Math.min(320, space - 16),
      ...(above ? {bottom:window.innerHeight - rect.top + 6} : {top:rect.bottom + 6})
    })
  }
  useEffect(() => {
    if (!peek) return
    const dismiss = () => setPeek(null)
    window.addEventListener('scroll', dismiss, true)
    window.addEventListener('resize', dismiss)
    return () => {
      window.removeEventListener('scroll', dismiss, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [peek])
  const [title, setTitle] = useState(note.title)
  const [description, setDescription] = useState(note.description)
  const [expanded, setExpanded] = useState(fresh || !!note.description)
  function changeDescription(value: string | null, show = !!value) {
    setDescription(value)
    setExpanded(show)
    writes.edit({ description: value })
  }
  const [color, setColor] = useState(note.color)
  const [ids, setIds] = useState(note.tag_ids)
  const [blocks, setBlocks] = useState(note.blocks)
  const [prompts, setPrompts] = useState(entryRows)
  const rows = [...blocks, ...prompts]
  const [panel, setPanel] = useState<'colors' | 'tags' | 'delete' | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [failed, setFailed] = useState(false)
  const tagButton = useRef<HTMLButtonElement>(null)
  const tagPicker = useRef<HTMLDivElement>(null)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const body = useRef<HTMLTextAreaElement>(null)
  const sensors = useSensors(useSensor(PointerSensor, {activationConstraint:{distance:4}}),
    useSensor(KeyboardSensor, {coordinateGetter: sortableKeyboardCoordinates}))

  useEffect(() => {
    if (fresh) titleRef.current?.focus({preventScroll:true})
    return () => { void writes.flush() }
  }, [writes])

  useEffect(() => {
    if (!panel) return
    const card = titleRef.current?.closest('article')
    function dismiss(e: PointerEvent | FocusEvent) {
      const target = e.target as Node
      const inside = panel === 'tags'
        ? tagButton.current?.contains(target) || tagPicker.current?.contains(target)
        : card?.contains(target)
      if (!inside) setPanel(null)
    }
    document.addEventListener('pointerdown', dismiss, true)
    document.addEventListener('focusin', dismiss, true)
    return () => {
      document.removeEventListener('pointerdown', dismiss, true)
      document.removeEventListener('focusin', dismiss, true)
    }
  }, [panel])

  function updateRows(rows: Block[]) {
    setBlocks(rows)
    writes.edit({blocks: rows.filter(b => b.text.trim())})
  }
  function focusBlock(id: string) {
    requestAnimationFrame(() => document.getElementById('block-' + id)?.focus())
  }
  function nextCheck(at: number) {
    if (rows[at].type === 'check' && !rows[at].text) {
      focusBlock(rows[at].id)
      return
    }
    const block = emptyBlock('check')
    updateRows([...blocks.slice(0,at), block, ...blocks.slice(at)])
    focusBlock(block.id)
  }
  function toggleTag(id: string) {
    const tag_ids = ids.includes(id) ? ids.filter(i => i !== id) : [...ids,id]
    setIds(tag_ids)
    writes.edit({tag_ids})
  }
  const selected = tags.filter(t => ids.includes(t.id))
  return <article ref={setNodeRef} data-card={note.id} aria-label={title || 'Untitled note'}
    data-folded={folded} className="paper note-card" style={{...paperStyle(color), left:note.x, top:note.y,
      transform:CSS.Translate.toString(transform), zIndex:isDragging ? 3 : undefined}}
    onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) {
        if (e.relatedTarget) setPanel(null)
        void writes.flush()
      }
    }}
    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setPeek(null); setPanel(null) } }}>
    {folded ? <div className="folded-head">
      <button className="handle" {...attributes} {...listeners} aria-label={'Move ' + (title || 'note')}><GripVertical/></button>
      <button ref={expandButton} className="expand-note" aria-expanded={false} aria-label={'Expand ' + (title || 'Untitled note')}
        onPointerEnter={e => { if (e.pointerType === 'mouse') glimpse(e.currentTarget) }}
        onPointerLeave={() => setPeek(null)}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible') && previousHeight.current === null) glimpse(e.currentTarget) }}
        onBlur={() => setPeek(null)} onClick={e => toggleFold(e.currentTarget)}>
        <span className="truncate">{title.trim() || 'Untitled note'}</span><ChevronsDown/>
      </button>
      {peek && !isDragging && createPortal(<div className="note-glimpse" style={{...paperStyle(color), ...peek}} aria-hidden>
        {selected.length > 0 && <div className="note-tags">{selected.map(tag => <TagChip key={tag.id} tag={tag}/>)}</div>}
        {description && <p>{description}</p>}
        {blocks.filter(b => b.text.trim()).map(b => <div key={b.id} className="glimpse-line">
          {b.type === 'check' && <input type="checkbox" checked={b.done} readOnly tabIndex={-1}/>}
          <span className={b.done ? 'line-through opacity-60' : ''}>{b.text}</span>
        </div>)}
        {!description && !blocks.some(b => b.text.trim()) && <span className="opacity-60">Empty note</span>}
      </div>, document.body)}
    </div> : <>
    <header className="note-head">
      <button className="handle" {...attributes} {...listeners} aria-label={'Move ' + (title || 'note')}><GripVertical/></button>
      <textarea ref={titleRef} rows={1} aria-label="Note title" placeholder="Title" maxLength={120} value={title}
        onChange={e => { setTitle(e.target.value); writes.edit({title:e.target.value}) }}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (description === null) focusBlock(rows[0].id)
            else { setExpanded(true); body.current?.focus() }
          }
        }}/>
      {description === null && <button title="Add description" aria-label="Add description" onClick={() => {
        changeDescription('', true)
        requestAnimationFrame(() => body.current?.focus())
      }}><FilePlus2/></button>}
      <button title="Note color" aria-label="Note color" aria-expanded={panel === 'colors'} onClick={() => setPanel(panel === 'colors' ? null : 'colors')}><Palette/></button>
      <button ref={tagButton} title="Tags" aria-label="Note tags" aria-expanded={panel === 'tags'} onClick={() => setPanel(panel === 'tags' ? null : 'tags')}><Tags/></button>
      <button title="Delete note" aria-label="Delete note" aria-expanded={panel === 'delete'} onClick={() => setPanel(panel === 'delete' ? null : 'delete')}><Trash2/></button>
    </header>
    {panel === 'colors' && <div className="papers" role="group" aria-label="Choose color">
      {Object.entries(papers).map(([name,hex]) => <button key={hex} title={name} aria-label={name}
        aria-pressed={color === hex} style={{background:hex}} onClick={() => {
          setColor(hex); writes.edit({color:hex}); setPanel(null)
        }}>{color === hex && <Check/>}</button>)}
    </div>}
    {panel === 'delete' && <div className="delete-prompt">
      <span>{failed ? 'Delete failed. Retry?' : 'Delete this note?'}</span>
      <button disabled={deleting} onClick={() => setPanel(null)}>Cancel</button>
      <button disabled={deleting} className="font-semibold text-red-800" onClick={async () => {
        setDeleting(true)
        try { await remove() } catch { setFailed(true); setDeleting(false) }
      }}>Delete</button>
    </div>}
    {(panel === 'tags' || selected.length > 0) && <div ref={tagPicker} className="note-tags">
      {(panel === 'tags' ? tags : selected).map(tag => <button key={tag.id} aria-pressed={ids.includes(tag.id)}
        onClick={() => panel === 'tags' ? toggleTag(tag.id) : setPanel('tags')}><TagChip tag={tag}/></button>)}
      {!tags.length && <span>Create a tag in Tags first.</span>}
    </div>}
    {description !== null && <div className="description-row">
      <textarea ref={body} rows={1} className="note-body" aria-label="Description" aria-expanded={expanded}
        placeholder={expanded ? 'Just start writing…' : 'Click to add description'}
        value={description} onFocus={() => setExpanded(true)} onClick={() => setExpanded(true)}
        onChange={e => changeDescription(e.target.value)}/>
      <button aria-label={expanded ? 'Clear description' : 'Remove description'}
        title={expanded ? 'Clear description' : 'Remove description'}
        onClick={() => changeDescription(expanded ? '' : null)}><X/></button>
    </div>}
    <div className="check-heading"><span>Checklist</span><span>Enter for the next item</span></div>
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({active, over}) => {
      if (over && over.id !== active.id) updateRows(arrayMove(blocks, blocks.findIndex(b => b.id === active.id), blocks.findIndex(b => b.id === over.id)))
    }}>
      <SortableContext items={rows} strategy={verticalListSortingStrategy}>
        {rows.map((block,i) => <BlockRow key={block.id} block={block} placeholder={i >= blocks.length} next={() => nextCheck(i+1)}
          change={patch => {
            if (i < blocks.length) {
              updateRows(blocks.map(b => b === block ? {...b,...patch} : b))
            } else if (patch.text) {
              // Keep the typed row's key so focus and the caret stay in place.
              updateRows([...blocks, {...block, ...patch}])
              setPrompts(entryRows())
            }
          }}
          remove={() => updateRows(blocks.filter(b => b !== block))}/>)}
      </SortableContext>
    </DndContext>
    <footer>
      <time dateTime={note.created_at}>{created(note.created_at)}</time>
      <button ref={foldButton} className="fold-note" title="Collapse note" aria-label="Collapse note" aria-expanded={true}
        onClick={e => toggleFold(e.currentTarget)}><ChevronsUp/></button>
    </footer>
    </>}
    {status === 'Unsaved' && <button className="text-xs font-semibold text-red-800" onClick={writes.flush}>Retry save</button>}
  </article>
}
