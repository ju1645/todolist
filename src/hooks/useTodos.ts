import { useCallback, useEffect, useMemo, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import type { Todo } from '../types/todo'
import { supabase } from '../lib/supabase'
import { clearLocalTodos, loadLocalTodos, saveLocalTodos } from '../lib/localTodos'
import { applyPatch, createTodoRepo } from '../lib/todoRepo'
import type { TodoPatch } from '../lib/todoRepo'

// 목록이 어디 데이터인지 함께 보관 ('local' 또는 사용자 id)
// → 로그아웃 직후 계정 데이터가 기기 저장소에 덮어써지는 것을 방지
interface State {
  source: string
  items: Todo[]
  // 서버에서 한 번이라도 불러왔는지 (기기 저장 모드는 항상 true)
  loaded: boolean
}

const LOCAL = 'local'

// 할 일 목록 + 저장 처리
// - 로그아웃 상태: 기기(localStorage)에 저장
// - 로그인 상태: Supabase에 저장, 다른 기기 변경은 실시간/화면 복귀 시 반영
export function useTodos(user: User | null) {
  const userId = user?.id ?? null
  const repo = useMemo(() => (userId && supabase ? createTodoRepo(supabase) : null), [userId])
  const source = userId ?? LOCAL

  const [state, setState] = useState<State>(() => ({ source: LOCAL, items: loadLocalTodos(), loaded: true }))
  const [error, setError] = useState<string | null>(null)
  // 이 기기에 남아 있는, 아직 계정으로 옮기지 않은 할 일 수
  const [localCount, setLocalCount] = useState(0)

  // 로그인/로그아웃으로 데이터 출처가 바뀌면 렌더링 중에 바로 전환
  if (state.source !== source) {
    const isLocal = source === LOCAL
    setState({ source, items: isLocal ? loadLocalTodos() : [], loaded: isLocal })
    setError(null)
    setLocalCount(isLocal ? 0 : loadLocalTodos().length)
  }

  // 기기 저장 모드일 때만 localStorage에 저장
  useEffect(() => {
    if (state.source === LOCAL) saveLocalTodos(state.items)
  }, [state])

  const reload = useCallback(async () => {
    if (!repo || !userId) return
    try {
      const items = await repo.list()
      setState({ source: userId, items, loaded: true })
      setError(null)
    } catch {
      setError('할 일을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.')
    }
  }, [repo, userId])

  // 로그인하면 서버에서 불러오기
  // (외부 시스템과의 동기화이며, 상태 변경은 응답을 받은 뒤 비동기로 일어남)
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    if (repo) reload()
  }, [repo, reload])

  // 다른 기기 변경 반영: 실시간 구독 + 화면으로 돌아왔을 때 다시 불러오기
  useEffect(() => {
    if (!repo || !userId || !supabase) return
    const client = supabase
    const onVisible = () => {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    const channel = client
      .channel(`todos-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'todos', filter: `user_id=eq.${userId}` },
        () => reload(),
      )
      .subscribe()
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      client.removeChannel(channel)
    }
  }, [repo, userId, reload])

  // 화면을 먼저 바꾸고 서버에 저장, 실패하면 알리고 서버 기준으로 되돌림
  const sync = (op: (r: NonNullable<typeof repo>) => Promise<void>) => {
    if (!repo) return
    op(repo).catch(() => {
      setError('저장하지 못했어요. 인터넷 연결을 확인해 주세요.')
      reload()
    })
  }

  const setItems = (fn: (items: Todo[]) => Todo[]) =>
    setState((s) => ({ ...s, items: fn(s.items) }))

  const add = (todo: Todo) => {
    setItems((items) => [...items, todo])
    sync((r) => r.upsert([todo]))
  }

  const update = (id: string, patch: TodoPatch) => {
    setItems((items) => items.map((t) => (t.id === id ? applyPatch(t, patch) : t)))
    sync((r) => r.update(id, patch))
  }

  const remove = (ids: string[]) => {
    const set = new Set(ids)
    setItems((items) => items.filter((t) => !set.has(t.id)))
    sync((r) => r.remove(ids))
  }

  // 이 기기의 할 일을 계정으로 옮기기 (같은 id는 덮어쓰기라 여러 번 눌러도 중복 없음)
  const importLocal = async () => {
    if (!repo) return
    try {
      await repo.upsert(loadLocalTodos())
      clearLocalTodos()
      setLocalCount(0)
      await reload()
    } catch {
      setError('할 일을 옮기지 못했어요. 잠시 후 다시 시도해 주세요.')
    }
  }

  const dismissLocal = () => setLocalCount(0)

  return {
    todos: state.items,
    loading: !state.loaded,
    error,
    localCount,
    add,
    update,
    remove,
    reload,
    importLocal,
    dismissLocal,
  }
}
