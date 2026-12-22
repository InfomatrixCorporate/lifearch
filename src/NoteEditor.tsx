import { createPortal } from 'react-dom'
import { useLayoutEffect, useEffect, useRef, useState, type CSSProperties } from 'react'
import { DndContext, useDraggable, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core'
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Check, ListTodo, StickyNote, List, ListChecks, ChevronsUp, ChevronsDown, GripVertical, FilePlus2, Palette, Tags, Trash2, X } from 'lucide-react'
import { TagSymbol } from './TagsPage'
import type { Tag } from './api/tags'
import type { NoteWrites, SaveState } from './api/noteWrites'
import type { Block, Note, Priority } from './api/notes'
import { atItemEdge } from './itemNavigation'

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

function BlockRow({ block, change, remove, next, navigate, removeEmpty, mergePrevious, placeholder, task, list }: {
  mergePrevious: () => boolean
  removeEmpty: () => void
  navigate: (direction: 'up' | 'down') => boolean
  task: boolean; list: boolean
  placeholder: boolean
  block: Block; change: (patch: Partial<Block>) => void; remove: () => void; next: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: block.id, disabled: placeholder })
  return <div ref={setNodeRef} className="note-row" data-empty={placeholder} data-separator={list && block.text.trim() === '--'} style={{ transform: CSS.Transform.toString(transform), transition, zIndex: isDragging ? 1 : 0 }}>
    <button type="button" className="handle" {...attributes} {...listeners} aria-label={'Move ' + (block.text || 'item')}><GripVertical/></button>
    {block.type === 'check' && <input type="checkbox" disabled={placeholder} aria-label={'Complete ' + block.text} checked={block.done} onChange={e => change({done:e.target.checked})}/>}
    {list && block.text.trim() === '--' && <hr className="list-separator"/>}
    <textarea id={'block-' + block.id} className={block.done ? 'line-through opacity-60' : ''} rows={1}
      aria-label={list ? (block.text.trim() === '--' ? 'Separator' : 'List item') : undefined}
      placeholder={list ? 'Type to add item' : block.type === 'check' ? 'Type to add check item' : task ? 'Type to add comment' : 'Type to add inline text'} value={block.text}
      onChange={e => change({ text: e.target.value })}
      onKeyDown={e => {
        if (e.key === 'Backspace' && e.currentTarget.selectionStart === 0 && e.currentTarget.selectionEnd === 0 &&
          !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) {
          if (!block.text) {
            e.preventDefault()
            removeEmpty()
            return
          }
          if (mergePrevious()) {
            e.preventDefault()
            return
          }
        }
        if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !e.nativeEvent.isComposing) {
          const direction = e.key === 'ArrowUp' ? 'up' : 'down'
          if (atItemEdge(e.currentTarget, direction) && navigate(direction)) e.preventDefault()
        }
        if ((list || block.type === 'check') && e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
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

function entryRows(list = false, checklist = false) {
  if (list) return [emptyBlock('text')]
  if (checklist) return [emptyBlock('check')]
  return [emptyBlock('check'), emptyBlock('text')]
}

type Props = {
  note: Note; tags: Tag[]; fresh: boolean; writes: NoteWrites; status: SaveState
  resizeStack: (card: HTMLElement, oldHeight: number) => void
  remove: () => Promise<void>
}

export function NoteEditor({ note, tags, fresh, writes, status, resizeStack, remove }: Props) {
  const task = note.kind === 'task'
  const list = note.kind === 'list'
  const checklist = note.kind === 'checklist'
  const simple = list || checklist
  const label = note.kind[0].toUpperCase() + note.kind.slice(1)
  const TypeIcon = {note:StickyNote, task:ListTodo, list:List, checklist:ListChecks}[note.kind]
  const noun = note.kind
  const [completed, setCompleted] = useState(note.completed)
  const [dueDate, setDueDate] = useState(note.due_date ?? '')
  const [priority, setPriority] = useState<Priority>(note.priority)
  const today = new Date()
  const todayString = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
  const overdue = !completed && !!dueDate && dueDate < todayString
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
  const [prompts, setPrompts] = useState(() => entryRows(list, checklist))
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
    if (rows[at] && (list || rows[at].type === 'check') && !rows[at].text) {
      focusBlock(rows[at].id)
      return
    }
    const block = emptyBlock(list ? 'text' : 'check')
    updateRows([...blocks.slice(0,at), block, ...blocks.slice(at)])
    focusBlock(block.id)
  }
  function toggleTag(id: string) {
    const tag_ids = ids.includes(id) ? ids.filter(i => i !== id) : [...ids,id]
    setIds(tag_ids)
    writes.edit({tag_ids})
  }
  const selected = tags.filter(t => ids.includes(t.id))
  return <article ref={setNodeRef} data-card={note.id} aria-label={title || `Untitled ${noun}`}
    data-folded={folded} data-completed={task && completed} className="paper note-card" style={{...paperStyle(color), left:note.x, top:note.y,
      transform:CSS.Translate.toString(transform), zIndex:isDragging ? 3 : undefined}}
    onBlur={e => {
      if (!e.currentTarget.contains(e.relatedTarget)) {
        if (e.relatedTarget) setPanel(null)
        void writes.flush()
      }
    }}
    onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setPeek(null); setPanel(null) } }}>
    <div className="task-label"><TypeIcon aria-hidden/>{label}
      {task && <><span data-priority={priority}>{priority}</span>
      <label className="task-completion"><input type="checkbox" checked={completed}
        aria-label={completed ? 'Mark task incomplete' : 'Mark task complete'} onChange={e => {
          setCompleted(e.target.checked); writes.edit({completed:e.target.checked})
        }}/>{completed ? 'Completed' : 'Complete'}</label>
      </>}
      {task && folded && dueDate && <time dateTime={dueDate} className={overdue ? 'overdue' : ''}>{dueDate}</time>}</div>
    {folded ? <div className="folded-head">
      <button className="handle" {...attributes} {...listeners} aria-label={'Move ' + (title || noun)}><GripVertical/></button>
      <button ref={expandButton} className="expand-note" aria-expanded={false} aria-label={'Expand ' + (title || `Untitled ${noun}`)}
        onPointerEnter={e => { if (e.pointerType === 'mouse') glimpse(e.currentTarget) }}
        onPointerLeave={() => setPeek(null)}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible') && previousHeight.current === null) glimpse(e.currentTarget) }}
        onBlur={() => setPeek(null)} onClick={e => toggleFold(e.currentTarget)}>
        <span className="truncate">{title.trim() || `Untitled ${noun}`}</span><ChevronsDown/>
      </button>
      {peek && !isDragging && createPortal(<div className="note-glimpse" style={{...paperStyle(color), ...peek}} aria-hidden>
        {selected.length > 0 && <div className="note-tags">{selected.map(tag => <TagChip key={tag.id} tag={tag}/>)}</div>}
        {!simple && description && <p>{description}</p>}
        {blocks.filter(b => b.text.trim()).map(b => list && b.text.trim() === '--' ? <hr key={b.id} className="list-separator"/> : <div key={b.id} className="glimpse-line">
          {b.type === 'check' && <input type="checkbox" checked={b.done} readOnly tabIndex={-1}/>}
          <span className={b.done ? 'line-through opacity-60' : ''}>{b.text}</span>
        </div>)}
        {!description && !blocks.some(b => b.text.trim()) && <span className="opacity-60">Empty {noun}</span>}
      </div>, document.body)}
    </div> : <>
    <header className="note-head">
      <button className="handle" {...attributes} {...listeners} aria-label={'Move ' + (title || noun)}><GripVertical/></button>
      <textarea ref={titleRef} rows={1} aria-label={`${label} title`} placeholder="Title" maxLength={120} value={title}
        onChange={e => { setTitle(e.target.value); writes.edit({title:e.target.value}) }}
        onKeyDown={e => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (simple || description === null) focusBlock(rows[0].id)
            else { setExpanded(true); body.current?.focus() }
          }
        }}/>
      {!simple && description === null && <button title="Add description" aria-label="Add description" onClick={() => {
        changeDescription('', true)
        requestAnimationFrame(() => body.current?.focus())
      }}><FilePlus2/></button>}
      <button title={`${label} color`} aria-label={`${label} color`} aria-expanded={panel === 'colors'} onClick={() => setPanel(panel === 'colors' ? null : 'colors')}><Palette/></button>
      <button ref={tagButton} title="Tags" aria-label={`${label} tags`} aria-expanded={panel === 'tags'} onClick={() => setPanel(panel === 'tags' ? null : 'tags')}><Tags/></button>
      <button title={`Delete ${noun}`} aria-label={`Delete ${noun}`} aria-expanded={panel === 'delete'} onClick={() => setPanel(panel === 'delete' ? null : 'delete')}><Trash2/></button>
    </header>
    {panel === 'colors' && <div className="papers" role="group" aria-label="Choose color">
      {Object.entries(papers).map(([name,hex]) => <button key={hex} title={name} aria-label={name}
        aria-pressed={color === hex} style={{background:hex}} onClick={() => {
          setColor(hex); writes.edit({color:hex}); setPanel(null)
        }}>{color === hex && <Check/>}</button>)}
    </div>}
    {panel === 'delete' && <div className="delete-prompt">
      <span>{failed ? 'Delete failed. Retry?' : `Delete this ${noun}?`}</span>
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
    {(task || checklist) && <div className="task-fields">
      <label className={task && overdue ? 'overdue' : ''}>{checklist ? 'Date (optional)' : 'Due by'}
        <input aria-label={checklist ? 'Checklist date' : 'Due by date'} type="date" value={dueDate} onChange={e => {
          setDueDate(e.target.value); writes.edit({due_date:e.target.value || null})
        }} onBlur={e => {
          // Date pickers differ in when they dispatch change; commit the final value on blur too.
          setDueDate(e.currentTarget.value); writes.edit({due_date:e.currentTarget.value || null})
        }}/>
      </label>
      {task && <fieldset className="task-priority">
        <legend>Priority</legend>
        <div className="priority-pills">
          {(['high', 'medium', 'low', 'urgent'] as const).map(value => <label key={value} className="priority-pill" data-priority={value}
            title={value[0].toUpperCase() + value.slice(1)}>
            <input type="radio" name={`priority-${note.id}`} value={value} checked={priority === value}
              aria-label={value[0].toUpperCase() + value.slice(1)} onChange={() => {
                setPriority(value); writes.edit({priority:value})
              }}/>
            <span aria-hidden>{value[0].toUpperCase()}</span>
          </label>)}
        </div>
      </fieldset>}
    </div>}
    {!simple && description !== null && <div className="description-row">
      <textarea ref={body} rows={1} className="note-body" aria-label="Description" aria-expanded={expanded}
        placeholder={expanded ? 'Just start writing…' : 'Click to add description'}
        value={description} onFocus={() => setExpanded(true)} onClick={() => setExpanded(true)}
        onChange={e => changeDescription(e.target.value)}/>
      <button aria-label={expanded ? 'Clear description' : 'Remove description'}
        title={expanded ? 'Clear description' : 'Remove description'}
        onClick={() => changeDescription(expanded ? '' : null)}><X/></button>
    </div>}
    <div className="check-heading"><span>{list ? 'Items' : task ? 'Checklist & comments' : 'Checklist'}</span></div>
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({active, over}) => {
      if (over && over.id !== active.id && blocks.some(b => b.id === active.id) && blocks.some(b => b.id === over.id)) updateRows(arrayMove(blocks, blocks.findIndex(b => b.id === active.id), blocks.findIndex(b => b.id === over.id)))
    }}>
      <SortableContext items={rows} strategy={verticalListSortingStrategy}>
        {rows.map((block,i) => <BlockRow key={block.id} block={block} task={task} list={list} placeholder={i >= blocks.length} next={() => nextCheck(i+1)}
          mergePrevious={() => {
            const previous = blocks[i-1]
            if (!previous || i >= blocks.length) return false
            const join = previous.text.length
            updateRows(blocks.filter(b => b.id !== block.id).map(b =>
              b.id === previous.id ? {...b, text:b.text + block.text} : b))
            requestAnimationFrame(() => {
              const input = document.getElementById('block-' + previous.id) as HTMLTextAreaElement | null
              if (!input) return
              input.focus({preventScroll:true})
              input.setSelectionRange(join, join)
              input.scrollIntoView({block:'nearest', inline:'nearest'})
            })
            return true
          }}
          removeEmpty={() => {
            const previous = rows[i-1]
            const input = previous
              ? document.getElementById('block-' + previous.id) as HTMLTextAreaElement | null
              : titleRef.current
            if (input) {
              input.focus({preventScroll:true})
              input.setSelectionRange(input.value.length, input.value.length)
              input.scrollIntoView({block:'nearest', inline:'nearest'})
            }
            // Entry prompts stay available for adding new items; only stored rows are deleted.
            if (i < blocks.length) updateRows(blocks.filter(b => b.id !== block.id))
          }}
          navigate={direction => {
            const adjacent = rows[i + (direction === 'up' ? -1 : 1)]
            if (!adjacent) return false
            const input = document.getElementById('block-' + adjacent.id) as HTMLTextAreaElement | null
            if (!input) return false
            input.focus({preventScroll:true})
            const position = direction === 'up' ? input.value.length : 0
            input.setSelectionRange(position, position)
            input.scrollIntoView({block:'nearest', inline:'nearest'})
            return true
          }}
          change={patch => {
            if (i < blocks.length) {
              updateRows(blocks.map(b => b === block ? {...b,...patch} : b))
            } else if (patch.text) {
              // Keep the typed row's key so focus and the caret stay in place.
              updateRows([...blocks, {...block, ...patch}])
              setPrompts(entryRows(list, checklist))
            }
          }}
          remove={() => updateRows(blocks.filter(b => b !== block))}/>)}
      </SortableContext>
    </DndContext>
    <footer>
      <time dateTime={note.created_at}>{created(note.created_at)}</time>
      <button ref={foldButton} className="fold-note" title={`Collapse ${noun}`} aria-label={`Collapse ${noun}`} aria-expanded={true}
        onClick={e => toggleFold(e.currentTarget)}><ChevronsUp/></button>
    </footer>
    </>}
    {status === 'Unsaved' && <button className="text-xs font-semibold text-red-800" onClick={writes.flush}>Retry save</button>}
  </article>
}
