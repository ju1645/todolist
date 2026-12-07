import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeSupabase } from './test/fakeSupabase'

// 가짜 Supabase를 주입해서 로그인/동기화 흐름을 검사
const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof createFakeSupabase> | null }))
vi.mock('./lib/supabase', async () => {
  const { createFakeSupabase } = await import('./test/fakeSupabase')
  fake.current = createFakeSupabase()
  return {
    get supabase() {
      return fake.current!.client
    },
  }
})

const { default: App } = await import('./App')

const serverRow = (id: string, text: string, extra = {}) => ({
  id,
  text,
  done: false,
  created_at: Number(id.replace(/\D/g, '')) || 1,
  due_date: null,
  priority: 'medium' as const,
  ...extra,
})

async function login(password = 'secret1') {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: /로그인하고/ }))
  await user.type(screen.getByLabelText('이메일'), 'me@example.com')
  await user.type(screen.getByLabelText('비밀번호'), `${password}{Enter}`)
  return user
}

describe('로그인 / 동기화', () => {
  beforeEach(() => {
    fake.current = createFakeSupabase()
  })

  it('로그인 전에는 기기 저장 모드로 표시된다', async () => {
    render(<App />)
    expect(await screen.findByText('📱 이 기기에만 저장 중')).toBeInTheDocument()
  })

  it('비밀번호가 틀리면 한국어 오류를 보여준다', async () => {
    render(<App />)
    await login('wrong-pw')
    expect(await screen.findByText('이메일 또는 비밀번호가 맞지 않아요.')).toBeInTheDocument()
  })

  it('로그인하면 서버의 할 일을 보여주고, 추가/완료/삭제가 서버에 저장된다', async () => {
    fake.current!.db.rows = [serverRow('s1', '서버에 있던 일')]
    render(<App />)
    const user = await login()

    expect(await screen.findByText('서버에 있던 일')).toBeInTheDocument()
    expect(screen.getByText('me@example.com')).toBeInTheDocument()

    await user.type(screen.getByLabelText('새 할 일'), '폰에서 추가{Enter}')
    await waitFor(() => expect(fake.current!.db.rows.map((r) => r.text)).toContain('폰에서 추가'))

    await user.click(screen.getAllByLabelText('완료')[0])
    await waitFor(() => expect(fake.current!.db.rows.find((r) => r.text === '폰에서 추가')!.done).toBe(true))

    await user.click(screen.getAllByRole('button', { name: '삭제' })[0])
    await waitFor(() => expect(fake.current!.db.rows.map((r) => r.text)).toEqual(['서버에 있던 일']))
    // 로그인 상태에서는 기기 저장소를 쓰지 않음
    expect(localStorage.getItem('todolist/todos') ?? '').not.toContain('서버에 있던 일')
  })

  it('이 기기에 있던 할 일을 계정으로 옮길 수 있다', async () => {
    localStorage.setItem(
      'todolist/todos',
      JSON.stringify([{ id: 'l1', text: '기기에 있던 일', done: false, createdAt: 5 }]),
    )
    render(<App />)
    const user = await login()

    expect(await screen.findByText(/이 기기에 저장된 할 일 1개가 있어요/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '옮기기' }))

    expect(await screen.findByText('기기에 있던 일')).toBeInTheDocument()
    expect(fake.current!.db.rows.map((r) => r.text)).toEqual(['기기에 있던 일'])
    expect(localStorage.getItem('todolist/todos')).toBeNull()
    expect(screen.queryByText(/계정으로 옮길까요/)).not.toBeInTheDocument()
  })

  it('로그아웃하면 기기 저장 모드로 돌아가고, 계정 데이터는 기기에 남지 않는다', async () => {
    fake.current!.db.rows = [serverRow('s1', '계정 데이터')]
    render(<App />)
    const user = await login()
    expect(await screen.findByText('계정 데이터')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '로그아웃' }))
    expect(await screen.findByText('📱 이 기기에만 저장 중')).toBeInTheDocument()
    expect(screen.queryByText('계정 데이터')).not.toBeInTheDocument()
    expect(localStorage.getItem('todolist/todos') ?? '[]').not.toContain('계정 데이터')
  })
})
