import { useState } from 'react'
import type { FormEvent } from 'react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

// Supabase 오류 메시지 → 한국어 안내
function toKoreanError(message: string): string {
  if (/invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 맞지 않아요.'
  if (/email not confirmed/i.test(message)) return '이메일 인증이 아직 안 됐어요. 받은 메일의 링크를 눌러 주세요.'
  if (/already registered/i.test(message)) return '이미 가입된 이메일이에요. 로그인해 주세요.'
  if (/at least 6 characters/i.test(message)) return '비밀번호는 6자 이상이어야 해요.'
  if (/valid email|invalid format/i.test(message)) return '이메일 형식이 올바르지 않아요.'
  if (/rate limit/i.test(message)) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
  return `문제가 생겼어요: ${message}`
}

type Mode = 'login' | 'signup'

// 로그인 / 회원가입 / 로그아웃 영역 (Supabase 설정이 없으면 표시하지 않음)
export function AuthPanel({ user }: { user: User | null }) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null)

  if (!supabase) return null
  const auth = supabase.auth

  if (user) {
    return (
      <div className="auth-bar">
        <span className="auth-status">
          ☁️ <strong>{user.email}</strong> 동기화 중
        </span>
        <button type="button" className="link-button" onClick={() => auth.signOut()}>
          로그아웃
        </button>
      </div>
    )
  }

  if (!open) {
    return (
      <div className="auth-bar">
        <span className="auth-status">📱 이 기기에만 저장 중</span>
        <button type="button" className="link-button" onClick={() => setOpen(true)}>
          로그인하고 PC·휴대폰 동기화
        </button>
      </div>
    )
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      if (mode === 'login') {
        const { error } = await auth.signInWithPassword({ email, password })
        if (error) throw error
        setOpen(false)
      } else {
        const { data, error } = await auth.signUp({
          email,
          password,
          // 인증 메일 링크를 누르면 이 앱으로 돌아오도록
          options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
        })
        if (error) throw error
        if (data.session) {
          setOpen(false)
        } else {
          setMessage({ type: 'info', text: '인증 메일을 보냈어요. 메일의 링크를 누르면 로그인돼요.' })
          setMode('login')
        }
      }
    } catch (err) {
      setMessage({ type: 'error', text: toKoreanError((err as Error).message) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="auth-form" onSubmit={submit}>
      <div className="auth-tabs" role="group" aria-label="로그인 방식">
        <button
          type="button"
          className={mode === 'login' ? 'active' : ''}
          aria-pressed={mode === 'login'}
          onClick={() => setMode('login')}
        >
          로그인
        </button>
        <button
          type="button"
          className={mode === 'signup' ? 'active' : ''}
          aria-pressed={mode === 'signup'}
          onClick={() => setMode('signup')}
        >
          회원가입
        </button>
      </div>
      <input
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="이메일"
        aria-label="이메일"
        autoComplete="email"
        required
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="비밀번호 (6자 이상)"
        aria-label="비밀번호"
        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
        minLength={6}
        required
      />
      {message && <p className={`auth-message ${message.type}`}>{message.text}</p>}
      <div className="auth-actions">
        <button type="submit" disabled={busy}>
          {busy ? '처리 중…' : mode === 'login' ? '로그인' : '가입하기'}
        </button>
        <button type="button" className="link-button" onClick={() => setOpen(false)}>
          취소
        </button>
      </div>
    </form>
  )
}
