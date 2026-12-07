import type { Todo } from '../types/todo'
import { applyPatch } from './todoRepo'
import type { TodoPatch } from './todoRepo'

// 서버에 아직 저장하지 못한 변경 (오프라인 대기열)
export type PendingOp =
  | { type: 'upsert'; todos: Todo[] }
  | { type: 'update'; id: string; patch: TodoPatch }
  | { type: 'remove'; ids: string[] }

const pendingKey = (userId: string) => `todolist/pending/${userId}`
const cacheKey = (userId: string) => `todolist/cache/${userId}`

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

export const loadPending = (userId: string) => read<PendingOp[]>(pendingKey(userId), [])
export const savePending = (userId: string, ops: PendingOp[]) =>
  ops.length
    ? localStorage.setItem(pendingKey(userId), JSON.stringify(ops))
    : localStorage.removeItem(pendingKey(userId))

// 마지막으로 서버에서 받은 목록 (오프라인으로 앱을 열어도 바로 보이도록)
export const loadCache = (userId: string) => read<Todo[] | null>(cacheKey(userId), null)
export const saveCache = (userId: string, todos: Todo[]) =>
  localStorage.setItem(cacheKey(userId), JSON.stringify(todos))

// 로그아웃 시 계정 데이터를 기기에서 지움
export function clearAccountData(userId: string) {
  localStorage.removeItem(pendingKey(userId))
  localStorage.removeItem(cacheKey(userId))
}

// 목록에 변경 하나 적용
export function applyOp(items: Todo[], op: PendingOp): Todo[] {
  switch (op.type) {
    case 'upsert': {
      const ids = new Set(op.todos.map((t) => t.id))
      return [...items.filter((t) => !ids.has(t.id)), ...op.todos]
    }
    case 'update':
      return items.map((t) => (t.id === op.id ? applyPatch(t, op.patch) : t))
    case 'remove': {
      const ids = new Set(op.ids)
      return items.filter((t) => !ids.has(t.id))
    }
  }
}

// 서버 목록 위에 아직 못 보낸 변경을 다시 적용 → 화면과 대기열이 어긋나지 않게
export const replay = (items: Todo[], ops: PendingOp[]) => ops.reduce(applyOp, items)

// 인터넷 연결 문제인지 (이 경우만 대기열에 남기고, 서버가 거부한 변경은 버림)
export function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return true
  if (err instanceof TypeError) return true
  const message = (err as { message?: string } | null)?.message ?? ''
  return /failed to fetch|network|load failed|fetch failed|timeout/i.test(message)
}
