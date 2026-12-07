import type { Priority, Todo } from '../types/todo'

export type SortOrder = 'created' | 'priority' | 'due'

export const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

const rankOf = (t: Todo) => PRIORITY_RANK[t.priority ?? 'medium']

// 마감일 비교: 빠른 날짜 먼저, 마감일 없는 항목은 맨 뒤
const compareDue = (a: Todo, b: Todo) => {
  if (a.dueDate === b.dueDate) return 0
  if (!a.dueDate) return 1
  if (!b.dueDate) return -1
  return a.dueDate < b.dueDate ? -1 : 1
}

// 정렬 기준에 따라 새 배열 반환
// - 기본은 최신순 (저장 배열은 추가한 순서라 뒤집어서 사용)
// - 우선순위/마감일 정렬에서 동점이면 최신 항목이 위 (안정 정렬)
// - 우선순위/마감일 정렬에서는 완료한 항목을 맨 아래로
export function sortTodos(todos: Todo[], order: SortOrder): Todo[] {
  const newestFirst = [...todos].reverse()
  if (order === 'created') return newestFirst
  return newestFirst.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1
    const primary = order === 'priority' ? rankOf(a) - rankOf(b) : compareDue(a, b)
    if (primary !== 0) return primary
    return order === 'priority' ? compareDue(a, b) : rankOf(a) - rankOf(b)
  })
}
