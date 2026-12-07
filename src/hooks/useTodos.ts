import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import type { Todo } from '../types/todo'
import { supabase } from '../lib/supabase'
import { clearLocalTodos, loadLocalTodos, saveLocalTodos } from '../lib/localTodos'
import { applyPatch, createTodoRepo } from '../lib/todoRepo'
import type { TodoPatch, TodoRepo } from '../lib/todoRepo'
import {
  clearAccountData,
  isNetworkError,
  loadCache,
  loadPending,
  replay,
  saveCache,
  savePending,
} from '../lib/pendingQueue'
import type { PendingOp } from '../lib/pendingQueue'

// 목록이 어디 데이터인지 함께 보관 ('local' 또는 사용자 id)
// → 로그아웃 직후 계정 데이터가 기기 저장소에 덮어써지는 것을 방지
interface State {
  source: string
  items: Todo[]
  // 표시할 데이터가 준비됐는지 (기기 저장 모드는 항상 true)
  loaded: boolean
}

const LOCAL = 'local'

export type SyncStatus = 'local' | 'synced' | 'syncing' | 'offline'

function runOp(repo: TodoRepo, op: PendingOp) {
  switch (op.type) {
    case 'upsert':
      return repo.upsert(op.todos)
    case 'update':
      return repo.update(op.id, op.patch)
    case 'remove':
      return repo.remove(op.ids)
  }
}

// 할 일 목록 + 저장 처리
// - 로그아웃 상태: 기기(localStorage)에 저장
// - 로그인 상태: Supabase에 저장, 다른 기기 변경은 실시간/화면 복귀 시 반영
// - 인터넷이 끊기면 변경을 대기열에 쌓아 두고, 연결되면 순서대로 다시 보냄 (#15)
export function useTodos(user: User | null) {
  const userId = user?.id ?? null
  const repo = useMemo(() => (userId && supabase ? createTodoRepo(supabase) : null), [userId])
  const source = userId ?? LOCAL

  const [state, setState] = useState<State>(() => ({ source: LOCAL, items: loadLocalTodos(), loaded: true }))
  const [error, setError] = useState<string | null>(null)
  // 이 기기에 남아 있는, 아직 계정으로 옮기지 않은 할 일 수
  const [localCount, setLocalCount] = useState(0)
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  const [pendingCount, setPendingCount] = useState(0)

  // 대기열은 순서대로 처리해야 해서 ref로 관리 (localStorage에도 저장해 앱을 다시 열어도 유지)
  const queueRef = useRef<PendingOp[]>([])
  const flushingRef = useRef(false)

  // 로그인/로그아웃으로 데이터 출처가 바뀌면 렌더링 중에 바로 전환
  if (state.source !== source) {
    if (source === LOCAL) {
      setState({ source, items: loadLocalTodos(), loaded: true })
      setLocalCount(0)
      setPendingCount(0)
    } else {
      // 마지막으로 받은 목록 + 못 보낸 변경으로 먼저 보여주고, 서버 응답으로 갱신
      const cached = loadCache(source)
      const pending = loadPending(source)
      setState({ source, items: replay(cached ?? [], pending), loaded: cached !== null })
      setLocalCount(loadLocalTodos().length)
      setPendingCount(pending.length)
    }
    setError(null)
  }

  // 출처가 바뀌면 대기열도 해당 사용자 것으로 교체
  useEffect(() => {
    queueRef.current = userId ? loadPending(userId) : []
  }, [userId])

  // 기기 저장 모드일 때만 localStorage에 저장
  useEffect(() => {
    if (state.source === LOCAL) saveLocalTodos(state.items)
  }, [state])

  const persistQueue = useCallback(() => {
    if (!userId) return
    savePending(userId, queueRef.current)
    setPendingCount(queueRef.current.length)
  }, [userId])

  const reload = useCallback(async () => {
    if (!repo || !userId) return
    try {
      const items = await repo.list()
      saveCache(userId, items)
      setState({ source: userId, items: replay(items, queueRef.current), loaded: true })
      setError(null)
      setOnline(true)
    } catch (err) {
      if (isNetworkError(err)) {
        setOnline(false)
        // 오프라인이면 저장된 목록으로라도 표시
        setState((s) => (s.source === userId ? { ...s, loaded: true } : s))
      } else {
        setError('할 일을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
      }
    }
  }, [repo, userId])

  // 대기열을 앞에서부터 서버로 전송
  const flush = useCallback(async () => {
    if (!repo || flushingRef.current) return
    flushingRef.current = true
    let rejected = false
    try {
      while (queueRef.current.length) {
        try {
          await runOp(repo, queueRef.current[0])
          setOnline(true)
        } catch (err) {
          if (isNetworkError(err)) {
            setOnline(false)
            break // 연결되면 다시 시도
          }
          rejected = true // 서버가 거부한 변경은 버림 (무한 재시도 방지)
        }
        queueRef.current = queueRef.current.slice(1)
        persistQueue()
      }
    } finally {
      flushingRef.current = false
    }
    if (rejected) {
      setError('일부 변경을 저장하지 못해 서버 기준으로 되돌렸어요.')
      await reload()
    }
  }, [repo, persistQueue, reload])

  // 로그인하면 못 보낸 변경부터 보내고 서버에서 불러오기
  // (외부 시스템과의 동기화이며, 상태 변경은 응답을 받은 뒤 비동기로 일어남)
  useEffect(() => {
    if (!repo) return
    // oxlint-disable-next-line react/set-state-in-effect
    flush().then(reload)
  }, [repo, flush, reload])

  // 다른 기기 변경 반영(실시간 구독, 화면 복귀) + 인터넷 연결 상태 감지
  useEffect(() => {
    if (!repo || !userId || !supabase) return
    const client = supabase
    const resync = () => flush().then(reload)
    const onVisible = () => {
      if (document.visibilityState === 'visible') resync()
    }
    const onOffline = () => setOnline(false)
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', resync)
    window.addEventListener('offline', onOffline)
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
      window.removeEventListener('online', resync)
      window.removeEventListener('offline', onOffline)
      client.removeChannel(channel)
    }
  }, [repo, userId, flush, reload])

  // 화면을 먼저 바꾸고 대기열에 넣어 전송
  const enqueue = (op: PendingOp) => {
    if (!repo) return
    queueRef.current = [...queueRef.current, op]
    persistQueue()
    flush()
  }

  const setItems = (fn: (items: Todo[]) => Todo[]) =>
    setState((s) => ({ ...s, items: fn(s.items) }))

  const add = (todo: Todo) => {
    setItems((items) => [...items, todo])
    enqueue({ type: 'upsert', todos: [todo] })
  }

  const update = (id: string, patch: TodoPatch) => {
    setItems((items) => items.map((t) => (t.id === id ? applyPatch(t, patch) : t)))
    enqueue({ type: 'update', id, patch })
  }

  const remove = (ids: string[]) => {
    const set = new Set(ids)
    setItems((items) => items.filter((t) => !set.has(t.id)))
    enqueue({ type: 'remove', ids })
  }

  // 이 기기의 할 일을 계정으로 옮기기 (같은 id는 덮어쓰기라 여러 번 눌러도 중복 없음)
  const importLocal = () => {
    const local = loadLocalTodos()
    setItems((items) => replay(items, [{ type: 'upsert', todos: local }]))
    enqueue({ type: 'upsert', todos: local })
    clearLocalTodos()
    setLocalCount(0)
  }

  const dismissLocal = () => setLocalCount(0)

  // 로그아웃: 계정 데이터(캐시, 못 보낸 변경)를 기기에서 지운 뒤 로그아웃
  const logout = async () => {
    if (userId) clearAccountData(userId)
    queueRef.current = []
    await supabase?.auth.signOut()
  }

  const status: SyncStatus = !userId
    ? 'local'
    : !online
      ? 'offline'
      : pendingCount > 0
        ? 'syncing'
        : 'synced'

  return {
    todos: state.items,
    loading: !state.loaded,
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
  }
}
