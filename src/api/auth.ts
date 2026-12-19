import type { SupabaseClient } from '@supabase/supabase-js'

// The caller supplies a platform-specific client and session storage.
export function createAuth(client: SupabaseClient, ownerId: string) {
  const { auth } = client
  const allowed = (id: string) => Boolean(ownerId) && id === ownerId

  return {
    subscribe(update: (email: string | null) => void) {
      const { data } = auth.onAuthStateChange((_, session) => {
        update(session && allowed(session.user.id) ? session.user.email ?? '' : null)
      })
      return () => data.subscription.unsubscribe()
    },
    async signIn(email: string, password: string) {
      const { data, error } = await auth.signInWithPassword({ email, password })
      if (error) throw error
      if (!allowed(data.user.id)) {
        await auth.signOut({ scope: 'local' })
        throw new Error('Invalid login credentials')
      }
    },
    async signOut() {
      const { error } = await auth.signOut({ scope: 'local' })
      if (error) throw error
    }
  }
}
