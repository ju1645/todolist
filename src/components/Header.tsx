import { useEffect, useRef, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import type { SyncStatus } from '../hooks/useTodos'
import type { Theme } from '../hooks/useTheme'
import { supabase } from '../lib/supabase'
import { MoonIcon, SunIcon } from './Icons'
import { Logo } from './Logo'

function StatusPill({ status, pendingCount }: { status: SyncStatus; pendingCount: number }) {
  const text = {
    local: '이 기기에만 저장',
    synced: '동기화됨',
    syncing: '저장 중…',
    offline: pendingCount ? `오프라인 · ${pendingCount}개 대기` : '오프라인',
  }[status]
  return (
    <span className={`status-pill status-${status}`} role="status">
      <span className="status-dot" aria-hidden="true" />
      {text}
    </span>
  )
}

// 계정 버튼 + 펼침 메뉴 (이메일, 로그아웃)
function AccountMenu({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const email = user.email ?? ''
  return (
    <div className="account" ref={ref}>
      <button
        type="button"
        className="avatar"
        onClick={() => setOpen((o) => !o)}
        aria-label="계정 메뉴"
        aria-expanded={open}
      >
        {email.charAt(0).toUpperCase() || '?'}
      </button>
      {open && (
        <div className="menu" role="menu">
          <p className="menu-email">{email}</p>
          <button type="button" role="menuitem" className="menu-item" onClick={onLogout}>
            로그아웃
          </button>
        </div>
      )}
    </div>
  )
}

export function Header({
  user,
  status,
  pendingCount,
  theme,
  onToggleTheme,
  onLogin,
  onLogout,
}: {
  user: User | null
  status: SyncStatus
  pendingCount: number
  theme: Theme
  onToggleTheme: () => void
  onLogin: () => void
  onLogout: () => void
}) {
  // 아이콘은 누르면 바뀔 모드를 표시 (라이트일 때 달 = 다크로 전환)
  const next = theme === 'dark' ? '라이트' : '다크'
  return (
    <header className="topbar">
      <h1 className="brand" aria-label="Todolist">
        <Logo />
      </h1>
      <div className="topbar-actions">
        {supabase && <StatusPill status={status} pendingCount={pendingCount} />}
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleTheme}
          aria-label={`${next} 모드로 전환`}
          title={`${next} 모드로 전환`}
        >
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </button>
        {supabase &&
          (user ? (
            <AccountMenu user={user} onLogout={onLogout} />
          ) : (
            <button type="button" className="btn btn-secondary btn-sm" onClick={onLogin}>
              로그인
            </button>
          ))}
      </div>
    </header>
  )
}
