import { useCallback, useEffect, useRef, useState } from 'react'
import type { FocusEvent, FormEvent, KeyboardEvent } from 'react'
import type { Priority, Todo } from './types/todo'
import { addDays, describeDue, toDateString } from './utils/date'
import { Header } from './components/Header'
import { ChevronLeftIcon, ChevronRightIcon, PencilIcon, TrashIcon } from './components/Icons'
import { LoginModal } from './components/LoginModal'
import { useAuth } from './hooks/useAuth'
import { useTheme } from './hooks/useTheme'
import { useTodos } from './hooks/useTodos'
import { sortTodos } from './utils/sort'
import type { SortOrder } from './utils/sort'
import './App.css'

const SORT_KEY = 'todolist/sort'

const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'high', label: '높음' },
  { value: 'medium', label: '보통' },
  { value: 'low', label: '낮음' },
]

const SORT_ORDERS: { value: SortOrder; label: string }[] = [
  { value: 'created', label: '최신순' },
  { value: 'priority', label: '우선순위순' },
  { value: 'due', label: '마감일순' },
]

// 목록 필터 종류
type Filter = 'all' | 'active' | 'done'

const FILTERS: { value: Filter; label: string; emptyText: string }[] = [
  { value: 'all', label: '전체', emptyText: '아직 할 일이 없어요.' },
  { value: 'active', label: '진행 중', emptyText: '진행 중인 할 일이 없어요.' },
  { value: 'done', label: '완료', emptyText: '완료한 할 일이 없어요.' },
]

function loadSortOrder(): SortOrder {
  const saved = localStorage.getItem(SORT_KEY)
  return SORT_ORDERS.some((o) => o.value === saved) ? (saved as SortOrder) : 'created'
}

// 우선순위 선택 박스
function PrioritySelect({
  value,
  onChange,
  label,
  onKeyDown,
}: {
  value: Priority
  onChange: (value: Priority) => void
  label: string
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void
}) {
  return (
    <select
      className={`select priority-select priority-${value}`}
      value={value}
      onChange={(e) => onChange(e.target.value as Priority)}
      onKeyDown={onKeyDown}
      aria-label={label}
    >
      {PRIORITIES.map((p) => (
        <option key={p.value} value={p.value}>
          {p.label}
        </option>
      ))}
    </select>
  )
}

// 우선순위 표시 (보통은 표시하지 않아 화면을 단순하게 유지)
function PriorityBadge({ priority }: { priority: Priority }) {
  if (priority === 'medium') return null
  const label = PRIORITIES.find((p) => p.value === priority)!.label
  return <span className={`priority priority-${priority}`}>{label}</span>
}

// 마감일 표시 (완료된 항목은 강조하지 않음)
function DueBadge({ due, today, done }: { due: string; today: string; done: boolean }) {
  const { label, status } = describeDue(due, today)
  return <span className={`due due-${done ? 'later' : status}`}>📅 {label}</span>
}

// 날짜 입력칸 + 하루 전/후 화살표 버튼
function DueDateField({
  value,
  onChange,
  label,
  onKeyDown,
  showPreview = false,
}: {
  value: string
  onChange: (value: string) => void
  label: string
  onKeyDown?: (e: KeyboardEvent<HTMLElement>) => void
  // 브라우저 언어와 상관없이 읽기 쉬운 한국어 날짜 미리보기 (#6)
  showPreview?: boolean
}) {
  // 비어 있으면 오늘을 기준으로 이동
  const shift = (days: number) => onChange(addDays(value || toDateString(), days))
  // 버튼 클릭 시 포커스를 뺏지 않도록 (수정 모드 blur 저장 방지)
  const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault()

  return (
    <div className="due-field">
      <button
        type="button"
        className="due-arrow"
        onMouseDown={keepFocus}
        onClick={() => shift(-1)}
        aria-label={`${label} 하루 전`}
      >
        <ChevronLeftIcon />
      </button>
      <input
        type="date"
        className="due-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        aria-label={label}
      />
      <button
        type="button"
        className="due-arrow"
        onMouseDown={keepFocus}
        onClick={() => shift(1)}
        aria-label={`${label} 하루 후`}
      >
        <ChevronRightIcon />
      </button>
      {showPreview && (
        <span className="due-preview" aria-live="polite">
          {value ? describeDue(value, toDateString()).label : '마감일 없음'}
        </span>
      )}
    </div>
  )
}

function App() {
  const { user, ready } = useAuth()
  const {
    todos,
    loading,
    error,
    localCount,
    pendingCount,
    status,
    add,
    update,
    remove,
    reload,
    importLocal,
    dismissLocal,
    logout,
  } = useTodos(user)
  const { theme, toggle: toggleTheme } = useTheme()
  const [loginOpen, setLoginOpen] = useState(false)
  const closeLogin = useCallback(() => setLoginOpen(false), [])

  const handleLogout = () => {
    if (
      pendingCount > 0 &&
      !window.confirm(`아직 서버에 저장하지 못한 변경 ${pendingCount}개가 있어요. 로그아웃하면 사라져요. 로그아웃할까요?`)
    )
      return
    logout()
  }
  const [input, setInput] = useState('')
  // 마감일 기본값은 오늘 (지우면 마감일 없이 추가)
  const [dueInput, setDueInput] = useState(() => toDateString())
  const [priorityInput, setPriorityInput] = useState<Priority>('medium')
  // 수정 중인 항목 id와 입력값
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editText, setEditText] = useState('')
  const [editDue, setEditDue] = useState('')
  const [editPriority, setEditPriority] = useState<Priority>('medium')
  // Esc로 취소할 때 뒤따르는 blur에서 저장되지 않도록 막는 플래그
  const cancelEditRef = useRef(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>(loadSortOrder)

  useEffect(() => {
    localStorage.setItem(SORT_KEY, sortOrder)
  }, [sortOrder])

  const addTodo = (e: FormEvent) => {
    e.preventDefault()
    const text = input.trim()
    if (!text) return
    add({
      id: crypto.randomUUID(),
      text,
      done: false,
      createdAt: Date.now(),
      priority: priorityInput,
      ...(dueInput && { dueDate: dueInput }),
    })
    setInput('')
    // 추가 후 다시 오늘로 (자정을 넘겨 켜 둔 경우도 새 날짜로)
    setDueInput(toDateString())
    setPriorityInput('medium')
  }

  const toggleTodo = (todo: Todo) => update(todo.id, { done: !todo.done })

  const removeTodo = (id: string) => remove([id])

  const startEdit = (todo: Todo) => {
    cancelEditRef.current = false
    setEditingId(todo.id)
    setEditText(todo.text)
    setEditDue(todo.dueDate ?? '')
    setEditPriority(todo.priority ?? 'medium')
  }

  const saveEdit = () => {
    if (cancelEditRef.current || editingId === null) return
    const text = editText.trim()
    // 빈 텍스트면 원래 내용 유지, 마감일은 비우면 삭제
    update(editingId, {
      ...(text && { text }),
      priority: editPriority,
      dueDate: editDue || null,
    })
    setEditingId(null)
  }

  // 수정 영역(텍스트 + 우선순위 + 마감일) 밖으로 포커스가 나갈 때만 저장
  const handleEditBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
    saveEdit()
  }

  const cancelEdit = () => {
    cancelEditRef.current = true
    setEditingId(null)
  }

  const handleEditKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    // 한글 조합 중 Enter는 무시 (마지막 글자 중복/잘림 방지)
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Enter') saveEdit()
    else if (e.key === 'Escape') cancelEdit()
  }

  const remaining = todos.filter((t) => !t.done).length
  const doneCount = todos.length - remaining

  // 완료된 항목 일괄 삭제 (되돌릴 수 없으므로 한 번 확인)
  const clearDone = () => {
    if (!window.confirm(`완료한 할 일 ${doneCount}개를 삭제할까요?`)) return
    remove(todos.filter((t) => t.done).map((t) => t.id))
  }

  // 현재 필터에 맞는 항목만, 선택한 순서로 표시
  const visibleTodos = sortTodos(
    todos.filter((t) => (filter === 'active' ? !t.done : filter === 'done' ? t.done : true)),
    sortOrder,
  )
  const currentFilter = FILTERS.find((f) => f.value === filter)!
  const today = toDateString()

  return (
    <main className="app">
      <Header
        user={user}
        status={status}
        pendingCount={pendingCount}
        theme={theme}
        onToggleTheme={toggleTheme}
        onLogin={() => setLoginOpen(true)}
        onLogout={handleLogout}
      />
      {loginOpen && <LoginModal onClose={closeLogin} />}

      {error && (
        <div className="notice error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn-text" onClick={reload}>
            다시 불러오기
          </button>
        </div>
      )}

      {localCount > 0 && (
        <div className="notice">
          <span>이 기기에 저장된 할 일 {localCount}개가 있어요. 계정으로 옮길까요?</span>
          <span className="notice-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={importLocal}>
              옮기기
            </button>
            <button type="button" className="btn-text" onClick={dismissLocal}>
              나중에
            </button>
          </span>
        </div>
      )}

      <form className="card composer" onSubmit={addTodo}>
        <div className="form-row">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="할 일을 입력하세요"
            aria-label="새 할 일"
          />
          <button type="submit" className="btn btn-primary">
            추가
          </button>
        </div>
        <div className="form-options">
          <PrioritySelect value={priorityInput} onChange={setPriorityInput} label="우선순위" />
          <DueDateField value={dueInput} onChange={setDueInput} label="마감일" showPreview />
        </div>
      </form>

      <div className="toolbar">
        <div className="segmented" role="group" aria-label="필터">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              className={filter === f.value ? 'active' : ''}
              aria-pressed={filter === f.value}
              onClick={() => setFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <select
          className="select sort-select"
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as SortOrder)}
          aria-label="정렬"
        >
          {SORT_ORDERS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <section className="card list-card">
      {!ready || loading ? (
        <p className="empty">불러오는 중…</p>
      ) : visibleTodos.length === 0 ? (
        <p className="empty">
          {todos.length === 0 ? FILTERS[0].emptyText : currentFilter.emptyText}
        </p>
      ) : (
        <ul className="todo-list">
          {visibleTodos.map((todo) => (
            <li key={todo.id} className={todo.done ? 'done' : ''}>
              <div className="todo-item">
                <input
                  type="checkbox"
                  className="check"
                  checked={todo.done}
                  onChange={() => toggleTodo(todo)}
                  aria-label="완료"
                />
                {editingId === todo.id ? (
                  <div className="edit-fields" onBlur={handleEditBlur}>
                    <input
                      className="edit-input"
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      onKeyDown={handleEditKeyDown}
                      aria-label="할 일 수정"
                      autoFocus
                    />
                    <PrioritySelect
                      value={editPriority}
                      onChange={setEditPriority}
                      onKeyDown={handleEditKeyDown}
                      label="우선순위 수정"
                    />
                    <DueDateField
                      value={editDue}
                      onChange={setEditDue}
                      onKeyDown={handleEditKeyDown}
                      label="마감일 수정"
                    />
                  </div>
                ) : (
                  <div className="todo-content">
                    <div className="todo-title">
                      <PriorityBadge priority={todo.priority ?? 'medium'} />
                      <span
                        className="todo-text"
                        onDoubleClick={() => startEdit(todo)}
                        title="더블클릭해서 수정"
                      >
                        {todo.text}
                      </span>
                    </div>
                    {todo.dueDate && <DueBadge due={todo.dueDate} today={today} done={todo.done} />}
                  </div>
                )}
              </div>
              {editingId !== todo.id && (
                <div className="actions">
                  <button type="button" className="icon-btn" onClick={() => startEdit(todo)} aria-label="수정">
                    <PencilIcon />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => removeTodo(todo.id)}
                    aria-label="삭제"
                  >
                    <TrashIcon />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      </section>

      <div className="footer">
        <p className="summary">
          남은 할 일 {remaining}개 / 전체 {todos.length}개
        </p>
        {doneCount > 0 && (
          <button type="button" className="btn-text clear-done" onClick={clearDone}>
            완료 항목 지우기 ({doneCount})
          </button>
        )}
      </div>
    </main>
  )
}

export default App
