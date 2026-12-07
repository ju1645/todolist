import { describe, expect, it } from 'vitest'
import type { Todo } from '../types/todo'
import { applyOp, isNetworkError, replay } from './pendingQueue'

const t = (id: string, extra: Partial<Todo> = {}): Todo => ({ id, text: id, done: false, createdAt: 1, ...extra })

describe('pendingQueue', () => {
  it('upsert / update / remove 를 순서대로 적용한다', () => {
    const result = replay(
      [t('a'), t('b', { dueDate: '2026-12-10' })],
      [
        { type: 'upsert', todos: [t('c')] },
        { type: 'update', id: 'b', patch: { done: true, dueDate: null } },
        { type: 'remove', ids: ['a'] },
      ],
    )
    expect(result).toEqual([t('b', { done: true }), t('c')])
  })

  it('같은 id upsert는 중복 없이 교체한다', () => {
    expect(applyOp([t('a')], { type: 'upsert', todos: [t('a', { text: '새 내용' })] })).toEqual([
      t('a', { text: '새 내용' }),
    ])
  })

  it('연결 오류만 네트워크 오류로 판단한다', () => {
    expect(isNetworkError(new TypeError('Failed to fetch'))).toBe(true)
    expect(isNetworkError({ message: 'TypeError: Failed to fetch' })).toBe(true)
    expect(isNetworkError({ message: 'new row violates row-level security policy', code: '42501' })).toBe(false)
  })
})
