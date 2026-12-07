import type { SupabaseClient } from '@supabase/supabase-js'
import type { Priority, Todo } from '../types/todo'

// Supabase todos 테이블 한 줄 (supabase/schema.sql 참고)
export interface TodoRow {
  id: string
  text: string
  done: boolean
  created_at: number
  due_date: string | null
  priority: Priority
}

// 부분 수정값 (dueDate: null 이면 마감일 삭제 — JSON으로 대기열에 저장해도 유지되도록 null 사용)
export interface TodoPatch {
  text?: string
  done?: boolean
  priority?: Priority
  dueDate?: string | null
}

export function toRow(t: Todo): TodoRow {
  return {
    id: t.id,
    text: t.text,
    done: t.done,
    created_at: t.createdAt,
    due_date: t.dueDate ?? null,
    priority: t.priority ?? 'medium',
  }
}

export function fromRow(r: TodoRow): Todo {
  return {
    id: r.id,
    text: r.text,
    done: r.done,
    createdAt: Number(r.created_at),
    priority: r.priority,
    ...(r.due_date && { dueDate: r.due_date }),
  }
}

// 부분 수정값 → 테이블 컬럼
export function patchToRow(patch: TodoPatch): Partial<TodoRow> {
  const row: Partial<TodoRow> = {}
  if (patch.text !== undefined) row.text = patch.text
  if (patch.done !== undefined) row.done = patch.done
  if (patch.priority !== undefined) row.priority = patch.priority
  if ('dueDate' in patch) row.due_date = patch.dueDate ?? null
  return row
}

// 할 일 항목에 부분 수정값 적용 (화면 즉시 반영용)
export function applyPatch(t: Todo, patch: TodoPatch): Todo {
  const { dueDate: _old, ...rest } = t
  const dueDate = 'dueDate' in patch ? patch.dueDate : t.dueDate
  const { dueDate: _p, ...others } = patch
  return { ...rest, ...others, ...(dueDate ? { dueDate } : {}) }
}

// 로그인한 사용자의 할 일 저장소 (행 단위 보안(RLS)으로 본인 데이터만 접근)
export function createTodoRepo(client: SupabaseClient) {
  const table = () => client.from('todos')
  const check = <T>({ data, error }: { data: T; error: unknown }) => {
    if (error) throw error
    return data
  }

  return {
    async list(): Promise<Todo[]> {
      const rows = check(await table().select('id, text, done, created_at, due_date, priority').order('created_at'))
      return (rows as TodoRow[]).map(fromRow)
    },
    async upsert(todos: Todo[]) {
      if (todos.length) check(await table().upsert(todos.map(toRow)))
    },
    async update(id: string, patch: TodoPatch) {
      check(await table().update(patchToRow(patch)).eq('id', id))
    },
    async remove(ids: string[]) {
      if (ids.length) check(await table().delete().in('id', ids))
    },
  }
}

export type TodoRepo = ReturnType<typeof createTodoRepo>
