import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { CloseIcon } from './Icons'

// Supabase 오류 메시지 → 한국어 안내
function toKoreanError(message: string): string {
  if (/invalid login credentials/i.test(message)) return '이메일 또는 비밀번호가 맞지 않아요.'
  if (/email not confirmed/i.test(message)) return '이메일 인증이 아직 안 됐어요. 받은 메일의 링크를 눌러 주세요.'
  if (/already registered/i.test(message)) return '이미 가입된 이메일이에요. 로그인해 주세요.'
  if (/at least 6 characters/i.test(message)) return '비밀번호는 6자 이상이어야 해요.'
  if (/valid email|invalid format/i.test(message)) return '이메일 형식이 올바르지 않아요.'
  if (/rate limit/i.test(message)) return '요청이 너무 많아요. 잠시 후 다시 시도해 주세요.'
  if (/failed to fetch|network/i.test(message)) return '인터넷 연결을 확인해 주세요.'
  return `문제가 생겼어요: ${message}`
}

type Mode = 'login' | 'signup'

// 로그인 / 회원가입 창 (휴대폰에서는 아래에서 올라오는 시트)
export function LoginModal({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<Mode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ type: 'error' | 'info'; text: string } | null>(null)

  // Esc로 닫기 + 뒤쪽 화면 스크롤 막기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  if (!supabase) return null
  const auth = supabase.auth

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      if (mode === 'login') {
        const { error } = await auth.signInWithPassword({ email, password })
        if (error) throw error
        onClose()
      } else {
        const { data, error } = await auth.signUp({
          email,
          password,
          // 인증 메일 링크를 누르면 이 앱으로 돌아오도록
          options: { emailRedirectTo: `${window.location.origin}${import.meta.env.BASE_URL}` },
        })
        if (error) throw error
        if (data.session) {
          onClose()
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

  const switchMode = (next: Mode) => {
    setMode(next)
    setMessage(null)
  }

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="login-title">
        <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="닫기">
          <CloseIcon />
        </button>
        <h2 id="login-title" className="modal-title">
          {mode === 'login' ? '로그인' : '회원가입'}
        </h2>
        <p className="modal-desc">로그인하면 PC와 휴대폰에서 같은 할 일을 볼 수 있어요.</p>

        <form className="login-form" onSubmit={submit}>
          <input
            className="field"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="이메일"
            aria-label="이메일"
            autoComplete="email"
            autoFocus
            required
          />
          <input
            className="field"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호 (6자 이상)"
            aria-label="비밀번호"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={6}
            required
          />
          {message && (
            <p className={`login-message ${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
              {message.text}
            </p>
          )}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? '처리 중…' : mode === 'login' ? '로그인하기' : '가입하기'}
          </button>
        </form>

        <p className="modal-switch">
          {mode === 'login' ? '아직 계정이 없나요?' : '이미 계정이 있나요?'}
          <button
            type="button"
            className="btn-text"
            onClick={() => switchMode(mode === 'login' ? 'signup' : 'login')}
          >
            {mode === 'login' ? '회원가입' : '로그인'}
          </button>
        </p>
      </div>
    </div>
  )
}
