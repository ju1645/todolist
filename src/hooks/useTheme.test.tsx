import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from '../App'

describe('다크모드', () => {
  it('기본은 라이트이고, 버튼으로 다크 ↔ 라이트를 전환하며 선택이 저장된다', async () => {
    const user = userEvent.setup()
    const { unmount } = render(<App />)

    expect(document.documentElement.dataset.theme).toBe('light')
    await user.click(screen.getByRole('button', { name: '다크 모드로 전환' }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(screen.getByRole('button', { name: '라이트 모드로 전환' })).toBeInTheDocument()

    // 다시 열어도 유지
    unmount()
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('dark')
    await user.click(screen.getByRole('button', { name: '라이트 모드로 전환' }))
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('예전 "시스템 설정" 저장값은 라이트로 처리한다', () => {
    localStorage.setItem('todolist/theme', 'system')
    render(<App />)
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
