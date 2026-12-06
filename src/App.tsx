import { useEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import type { Todo } from './types/todo'
import './App.css'

const STORAGE_KEY = 'todolist/todos'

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
  // 수정 중인 항목 id와 입력값
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  // Esc로 취소할 때 뒤따르는 blur에서 저장되지 않도록 막는 플래그
  const cancelEditRef = useRef(false)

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

  const startEdit = (todo: Todo) => {
    cancelEditRef.current = false
    setEditingId(todo.id)
    setEditText(todo.text)
  }

  const saveEdit = () => {
    if (cancelEditRef.current || editingId === null) return
    const text = editText.trim()
    // 빈 값이면 원래 내용 유지
    if (text) {
      setTodos((prev) => prev.map((t) => (t.id === editingId ? { ...t, text } : t)))
    }
    setEditingId(null)
  }

  const cancelEdit = () => {
    cancelEditRef.current = true
    setEditingId(null)
  }

  const handleEditKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // 한글 조합 중 Enter는 무시 (마지막 글자 중복/잘림 방지)
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') saveEdit()
    else if (e.key === 'Escape') cancelEdit()
  }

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
              <div className="todo-item">
                <input
                  type="checkbox"
                  checked={todo.done}
                  onChange={() => toggleTodo(todo.id)}
                  aria-label="완료"
                />
                {editingId === todo.id ? (
                  <input
                    className="edit-input"
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    onKeyDown={handleEditKeyDown}
                    onBlur={saveEdit}
                    aria-label="할 일 수정"
                    autoFocus
                  />
                ) : (
                  <span onDoubleClick={() => startEdit(todo)} title="더블클릭해서 수정">
                    {todo.text}
                  </span>
                )}
              </div>
              {editingId !== todo.id && (
                <div className="actions">
                  <button onClick={() => startEdit(todo)} aria-label="수정">
                    ✎
                  </button>
                  <button onClick={() => removeTodo(todo.id)} aria-label="삭제">
                    ✕
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="summary">남은 할 일 {remaining}개 / 전체 {todos.length}개</p>
    </main>
  )
}

export default App
