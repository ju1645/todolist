import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import type { Todo } from './types/todo'
import './App.css'

const STORAGE_KEY = 'todo-app/todos'

// localStorage에서 저장된 할 일 목록 불러오기
function loadTodos(): Todo[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as Todo[]) : []
  } catch {
    return []
  }
}

function App() {
  const [todos, setTodos] = useState<Todo[]>(loadTodos)
  const [input, setInput] = useState('')

  // 목록이 바뀔 때마다 저장
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos))
  }, [todos])

  const addTodo = (e: FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    setTodos((prev) => [
      ...prev,
      { id: crypto.randomUUID(), text, done: false, createdAt: Date.now() },
    ])
    setInput('')
  }

  const toggleTodo = (id: string) =>
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))

  const removeTodo = (id: string) =>
    setTodos((prev) => prev.filter((t) => t.id !== id))

  const remaining = todos.filter((t) => !t.done).length

  return (
    <main className="app">
      <h1>할 일 목록</h1>

      <form className="todo-form" onSubmit={addTodo}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="할 일을 입력하세요"
          aria-label="새 할 일"
        />
        <button type="submit">추가</button>
      </form>

      {todos.length === 0 ? (
        <p className="empty">아직 할 일이 없어요.</p>
      ) : (
        <ul className="todo-list">
          {todos.map((todo) => (
            <li key={todo.id} className={todo.done ? 'done' : ''}>
              <label>
                <input
                  type="checkbox"
                  checked={todo.done}
                  onChange={() => toggleTodo(todo.id)}
                />
                <span>{todo.text}</span>
              </label>
              <button onClick={() => removeTodo(todo.id)} aria-label="삭제">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="summary">남은 할 일 {remaining}개 / 전체 {todos.length}개</p>
    </main>
  )
}

export default App
