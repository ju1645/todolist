import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFakeSupabase } from './test/fakeSupabase'

// 가짜 Supabase를 주입해서 로그인/동기화 흐름을 검사
const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof createFakeSupabase> | null }))
vi.mock('./lib/supabase', () => ({
  get supabase() {
    return fake.current!.client
  },
}))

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

const db = () => fake.current!.db
const status = () => screen.getByRole('status')

// 상단 "로그인" → 로그인 창에서 이메일/비밀번호 입력 후 Enter
async function login(password = 'secret1') {
  const user = userEvent.setup()
  await user.click(await screen.findByRole('button', { name: '로그인' }))
  const dialog = screen.getByRole('dialog')
  await user.type(within(dialog).getByLabelText('이메일'), 'me@example.com')
  await user.type(within(dialog).getByLabelText('비밀번호'), `${password}{Enter}`)
  return user
}

describe('로그인 / 동기화', () => {
  beforeEach(() => {
    fake.current = createFakeSupabase()
  })

  it('로그인 전에는 "이 기기에만 저장" 상태와 로그인 버튼이 보인다', async () => {
    render(<App />)
    expect(await screen.findByText('이 기기에만 저장')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '로그인' })).toBeInTheDocument()
  })

  it('로그인 창은 별도 창으로 뜨고, 닫기/Esc로 닫힌다', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: '로그인' }))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '닫기' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '로그인' }))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('회원가입으로 전환할 수 있다', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(await screen.findByRole('button', { name: '로그인' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '회원가입' }))
    expect(screen.getByRole('heading', { name: '회원가입' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '가입하기' })).toBeInTheDocument()
  })

  it('비밀번호가 틀리면 한국어 오류를 보여주고 창은 유지된다', async () => {
    render(<App />)
    await login('wrong-pw')
    expect(await screen.findByText('이메일 또는 비밀번호가 맞지 않아요.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('로그인하면 창이 닫히고, 서버의 할 일 표시 + 추가/완료/삭제가 서버에 저장된다', async () => {
    db().rows = [serverRow('s1', '서버에 있던 일')]
    render(<App />)
    const user = await login()

    expect(await screen.findByText('서버에 있던 일')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(status()).toHaveTextContent('동기화됨'))

    // 계정 메뉴에 이메일 표시
    await user.click(screen.getByRole('button', { name: '계정 메뉴' }))
    expect(screen.getByText('me@example.com')).toBeInTheDocument()
    await user.keyboard('{Escape}')

    await user.type(screen.getByLabelText('새 할 일'), '폰에서 추가{Enter}')
    await waitFor(() => expect(db().rows.map((r) => r.text)).toContain('폰에서 추가'))

    await user.click(screen.getAllByLabelText('완료')[0])
    await waitFor(() => expect(db().rows.find((r) => r.text === '폰에서 추가')!.done).toBe(true))

    await user.click(screen.getAllByRole('button', { name: '삭제' })[0])
    await waitFor(() => expect(db().rows.map((r) => r.text)).toEqual(['서버에 있던 일']))
    // 로그인 상태에서는 기기(로그아웃용) 저장소를 쓰지 않음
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
    await waitFor(() => expect(db().rows.map((r) => r.text)).toEqual(['기기에 있던 일']))
    expect(localStorage.getItem('todolist/todos')).toBeNull()
    expect(screen.queryByText(/계정으로 옮길까요/)).not.toBeInTheDocument()
  })

  it('로그아웃하면 기기 저장 모드로 돌아가고, 계정 데이터는 기기에 남지 않는다', async () => {
    db().rows = [serverRow('s1', '계정 데이터')]
    render(<App />)
    const user = await login()
    expect(await screen.findByText('계정 데이터')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '계정 메뉴' }))
    await user.click(screen.getByRole('menuitem', { name: '로그아웃' }))
    expect(await screen.findByText('이 기기에만 저장')).toBeInTheDocument()
    expect(screen.queryByText('계정 데이터')).not.toBeInTheDocument()
    const all = Object.keys(localStorage).map((k) => localStorage.getItem(k)).join()
    expect(all).not.toContain('계정 데이터')
  })
})

describe('오프라인 대기열 (#15)', () => {
  beforeEach(() => {
    fake.current = createFakeSupabase()
  })

  it('오프라인에서 한 변경은 화면에 남고, 연결되면 서버로 전송된다', async () => {
    db().rows = [serverRow('s1', '원래 있던 일')]
    render(<App />)
    const user = await login()
    expect(await screen.findByText('원래 있던 일')).toBeInTheDocument()

    // 인터넷 끊김
    db().offline = true
    await user.type(screen.getByLabelText('새 할 일'), '지하철에서 추가{Enter}')
    await user.click(screen.getAllByLabelText('완료')[1]) // 원래 있던 일 완료

    expect(screen.getByText('지하철에서 추가')).toBeInTheDocument()
    await waitFor(() => expect(status()).toHaveTextContent('오프라인 · 2개 대기'))
    expect(db().rows.map((r) => r.text)).toEqual(['원래 있던 일'])
    // 앱을 닫아도 남도록 기기에 보관
    expect(localStorage.getItem('todolist/pending/user-1')).toContain('지하철에서 추가')

    // 다시 연결
    db().offline = false
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    await waitFor(() => expect(db().rows.map((r) => r.text)).toEqual(['원래 있던 일', '지하철에서 추가']))
    expect(db().rows[0].done).toBe(true)
    await waitFor(() => expect(status()).toHaveTextContent('동기화됨'))
    expect(localStorage.getItem('todolist/pending/user-1')).toBeNull()
  })

  it('오프라인으로 앱을 다시 열어도 마지막 목록과 못 보낸 변경이 보인다', async () => {
    db().rows = [serverRow('s1', '캐시된 일')]
    const first = render(<App />)
    const user = await login()
    expect(await screen.findByText('캐시된 일')).toBeInTheDocument()
    db().offline = true
    await user.type(screen.getByLabelText('새 할 일'), '못 보낸 일{Enter}')
    await waitFor(() => expect(status()).toHaveTextContent('오프라인'))
    first.unmount()

    // 오프라인 상태로 앱 재실행 (세션은 유지)
    render(<App />)
    expect(await screen.findByText('캐시된 일')).toBeInTheDocument()
    expect(screen.getByText('못 보낸 일')).toBeInTheDocument()
  })

  it('못 보낸 변경이 있을 때 로그아웃하면 확인을 받는다', async () => {
    render(<App />)
    const user = await login()
    await waitFor(() => expect(status()).toHaveTextContent('동기화됨'))
    db().offline = true
    await user.type(screen.getByLabelText('새 할 일'), '대기 중인 일{Enter}')
    await waitFor(() => expect(status()).toHaveTextContent('1개 대기'))

    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(screen.getByRole('button', { name: '계정 메뉴' }))
    await user.click(screen.getByRole('menuitem', { name: '로그아웃' }))
    expect(confirm).toHaveBeenCalledWith(expect.stringContaining('1개'))
    // 취소했으므로 로그인 유지
    expect(screen.getByRole('button', { name: '계정 메뉴' })).toBeInTheDocument()
    confirm.mockRestore()
  })
})
