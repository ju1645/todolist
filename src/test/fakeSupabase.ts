// 테스트용 가짜 Supabase (메모리에 저장, 필요한 기능만 흉내)
import type { TodoRow } from '../lib/todoRepo'

type Listener = (event: string, session: unknown) => void

export function createFakeSupabase() {
  // offline: true 이면 모든 DB 요청이 네트워크 오류로 실패
  const db = { rows: [] as TodoRow[], offline: false }
  let session: { user: { id: string; email: string } } | null = null
  const listeners = new Set<Listener>()
  const emit = (event: string) => listeners.forEach((cb) => cb(event, session))
  const ok = <T>(data: T) => Promise.resolve({ data, error: null })
  const net = <T>(data: T) =>
    db.offline
      ? Promise.resolve({ data: null, error: { message: 'TypeError: Failed to fetch', code: '' } })
      : ok(data)

  const auth = {
    getSession: () => ok({ session }),
    onAuthStateChange: (cb: Listener) => {
      listeners.add(cb)
      return { data: { subscription: { unsubscribe: () => listeners.delete(cb) } } }
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      if (password !== 'secret1') return { data: {}, error: { message: 'Invalid login credentials' } }
      session = { user: { id: 'user-1', email } }
      emit('SIGNED_IN')
      return { data: { session }, error: null }
    },
    signUp: () => ok({ session: null, user: { id: 'new' } }),
    signOut: async () => {
      session = null
      emit('SIGNED_OUT')
      return { error: null }
    },
  }

  const from = () => ({
    select: () => ({ order: () => net([...db.rows].sort((a, b) => a.created_at - b.created_at)) }),
    upsert: (list: TodoRow[]) => {
      if (db.offline) return net(null)
      for (const row of list) {
        db.rows = db.rows.filter((r) => r.id !== row.id).concat(row)
      }
      return ok(null)
    },
    update: (patch: Partial<TodoRow>) => ({
      eq: (_col: string, id: string) => {
        if (db.offline) return net(null)
        db.rows = db.rows.map((r) => (r.id === id ? { ...r, ...patch } : r))
        return ok(null)
      },
    }),
    delete: () => ({
      in: (_col: string, ids: string[]) => {
        if (db.offline) return net(null)
        db.rows = db.rows.filter((r) => !ids.includes(r.id))
        return ok(null)
      },
    }),
  })

  const channel = () => {
    const ch = { on: () => ch, subscribe: () => ch }
    return ch
  }

  return { client: { auth, from, channel, removeChannel: () => {} }, db }
}
