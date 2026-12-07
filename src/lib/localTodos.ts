import type { Todo } from '../types/todo'

// 로그인하지 않았을 때 사용하는 기기(localStorage) 저장소
const STORAGE_KEY = 'todolist/todos'

export function loadLocalTodos(): Todo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Todo[]) : []
  } catch {
    return []
  }
}

export function saveLocalTodos(todos: Todo[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
}

export function clearLocalTodos() {
  localStorage.removeItem(STORAGE_KEY)
}
