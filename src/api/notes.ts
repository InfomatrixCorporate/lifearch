import type { SupabaseClient } from '@supabase/supabase-js'

export type Block = { id: string; type: 'check' | 'text'; text: string; done: boolean }
export type CardKind = 'note' | 'task' | 'list' | 'checklist'
export type Priority = 'low' | 'medium' | 'high' | 'urgent'
export type Content = { title: string; description: string | null; color: string; blocks: Block[]; tag_ids: string[];
  kind: CardKind; due_date: string | null; priority: Priority }
export type Point = { x: number; y: number }
export type Note = Content & Point & { id: string; created_at: string; collapsed: boolean; completed: boolean }

export function createNotesApi(client: SupabaseClient) {
  const fields = 'id,title,description,color,blocks,tag_ids,created_at,x,y,collapsed,kind,due_date,priority,completed'
  return {
    async list(): Promise<Note[]> {
      const { data, error } = await client.from('notes').select(fields).order('created_at')
      if (error) throw error
      return data
    },
    async create(values: Content & Point): Promise<Note> {
      const { data, error } = await client.from('notes').insert(values).select(fields).single()
      if (error) throw error
      return data
    },
    async update(id: string, values: Partial<Content & Point & Pick<Note, 'collapsed' | 'completed'>>): Promise<Note> {
      const { data, error } = await client.from('notes').update(values).eq('id', id).select(fields).single()
      if (error) throw error
      return data
    },
    async remove(id: string) {
      const { error } = await client.from('notes').delete().eq('id', id).select('id').single()
      if (error) throw error
    }
  }
}
