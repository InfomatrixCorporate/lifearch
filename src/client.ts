import { createClient } from '@supabase/supabase-js'
import { createAuth } from './api/auth'

const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_OWNER_ID } = import.meta.env
const storage = {
  getItem(key: string) {
    return sessionStorage.getItem(key) ?? localStorage.getItem(key)
  },
  setItem(key: string, value: string) {
    const temporary = sessionStorage.getItem('temporary') === 'true'
    const destination = temporary ? sessionStorage : localStorage
    const other = temporary ? localStorage : sessionStorage
    other.removeItem(key)
    destination.setItem(key, value)
  },
  removeItem(key: string) {
    sessionStorage.removeItem(key)
    localStorage.removeItem(key)
  }
}

export const client = VITE_SUPABASE_URL && VITE_SUPABASE_PUBLISHABLE_KEY
  ? createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { storage } })
  : null
export const account = client && VITE_OWNER_ID ? createAuth(client, VITE_OWNER_ID) : null
