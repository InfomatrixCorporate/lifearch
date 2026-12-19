import type { SupabaseClient } from '@supabase/supabase-js'

export type Tag = { id: string; name: string; color: string; icon: string | null }
export type TagValues = Omit<Tag, 'id'>

export function createTagsApi(client: SupabaseClient) {
  const fields = 'id,name,color,icon'
  return {
    async list(): Promise<Tag[]> {
      const { data, error } = await client.from('tags').select(fields).order('position')
      if (error) throw error
      return data
    },
    async save(values: TagValues, id?: string): Promise<Tag> {
      const table = client.from('tags')
      const query = id ? table.update(values).eq('id', id) : table.insert(values)
      const { data, error } = await query.select(fields).single()
      if (error) throw error
      return data
    },
    async remove(id: string) {
      const { error } = await client.from('tags').delete().eq('id', id).select('id').single()
      if (error) throw error
    }
  }
}
