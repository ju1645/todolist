import { describe, expect, it } from 'vitest'
import type { Todo } from '../types/todo'
import { sortTodos } from './sort'

const todo = (id: string, extra: Partial<Todo> = {}): Todo => ({
  id,
  text: id,
  done: false,
  createdAt: Number(id),
  ...extra,
})

describe('sortTodos', () => {
  const list = [
    todo('1', { priority: 'low', dueDate: '2026-12-01' }),
    todo('2', { priority: 'high', dueDate: '2026-12-10' }),
    todo('3'), // 우선순위·마감일 없음 → 보통, 맨 뒤
    todo('4', { priority: 'high', dueDate: '2026-12-05' }),
    todo('5', { priority: 'medium', dueDate: '2026-12-05' }),
  ]
  const ids = (todos: Todo[]) => todos.map((t) => t.id)

  it('최신순은 나중에 추가한 항목이 위로 온다', () => {
    expect(ids(sortTodos(list, 'created'))).toEqual(['5', '4', '3', '2', '1'])
  })

  it('우선순위순: 높음 → 보통 → 낮음, 같으면 마감일 빠른 순', () => {
    expect(ids(sortTodos(list, 'priority'))).toEqual(['4', '2', '5', '3', '1'])
  })

  it('마감일순: 빠른 날짜 먼저, 같으면 우선순위, 마감일 없으면 맨 뒤', () => {
    expect(ids(sortTodos(list, 'due'))).toEqual(['1', '4', '5', '2', '3'])
  })

  it('우선순위/마감일 정렬에서 완료 항목은 맨 아래로 간다', () => {
    const withDone = [todo('1', { priority: 'high', done: true }), todo('2', { priority: 'low' })]
    expect(ids(sortTodos(withDone, 'priority'))).toEqual(['2', '1'])
    expect(ids(sortTodos(withDone, 'due'))).toEqual(['2', '1'])
    expect(ids(sortTodos(withDone, 'created'))).toEqual(['2', '1'])
  })

  it('동점이면 최신 항목이 위로 온다', () => {
    const same = [todo('1', { priority: 'high' }), todo('2', { priority: 'high' })]
    expect(ids(sortTodos(same, 'priority'))).toEqual(['2', '1'])
  })

  it('원본 배열을 바꾸지 않는다', () => {
    const copy = [...list]
    sortTodos(list, 'priority')
    expect(list).toEqual(copy)
  })
})
