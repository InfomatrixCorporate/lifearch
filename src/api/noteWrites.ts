import type { Note, createNotesApi } from './notes'

type Changes = Partial<Omit<Note, 'id' | 'created_at'>>
type Api = ReturnType<typeof createNotesApi>
export type SaveState = 'Saved' | 'Saving…' | 'Unsaved'

// Keep one request in flight per card. Edits made during a request are sent next.
export class NoteWrites {
  private changes: Changes = {}
  private timer?: ReturnType<typeof setTimeout>
  private writing = false
  private deleted = false
  state: SaveState = 'Saved'

  constructor(private api: Api, private id: string, private notify: (state: SaveState) => void) {}

  private mark(state: SaveState) {
    this.state = state
    this.notify(state)
  }

  edit(changes: Changes) {
    Object.assign(this.changes, changes)
    this.mark('Saving…')
    clearTimeout(this.timer)
    this.timer = setTimeout(this.flush, 400)
  }

  flush = async () => {
    clearTimeout(this.timer)
    if (this.writing || this.deleted || !Object.keys(this.changes).length) return
    this.writing = true
    const batch = this.changes
    this.changes = {}
    this.mark('Saving…')
    try {
      await this.api.update(this.id, batch)
    } catch {
      this.changes = {...batch, ...this.changes}
      this.writing = false
      this.mark('Unsaved')
      return
    }
    this.writing = false
    if (Object.keys(this.changes).length) void this.flush()
    else this.mark('Saved')
  }

  discard() {
    this.deleted = true
    clearTimeout(this.timer)
  }
}
