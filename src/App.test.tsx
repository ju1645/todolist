import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'

// 새 할 일 입력 후 추가
async function addTodo(text: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('새 할 일'), text)
  await user.click(screen.getByRole('button', { name: '추가' }))
  return user
}

describe('App', () => {
  it('할 일을 추가할 수 있다', async () => {
    render(<App />)
    await addTodo('장보기')
    expect(screen.getByText('장보기')).toBeInTheDocument()
    expect(screen.getByText('남은 할 일 1개 / 전체 1개')).toBeInTheDocument()
  })

  it('빈 값은 추가되지 않는다', async () => {
    render(<App />)
    await addTodo('   ')
    expect(screen.getByText('아직 할 일이 없어요.')).toBeInTheDocument()
  })

  it('완료 체크와 삭제가 된다', async () => {
    render(<App />)
    const user = await addTodo('운동')
    await user.click(screen.getByLabelText('완료'))
    expect(screen.getByText('남은 할 일 0개 / 전체 1개')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '삭제' }))
    expect(screen.queryByText('운동')).not.toBeInTheDocument()
  })

  it('Enter로 수정 내용을 저장한다', async () => {
    render(<App />)
    const user = await addTodo('책 읽기')
    await user.dblClick(screen.getByText('책 읽기'))
    const input = screen.getByLabelText('할 일 수정')
    await user.clear(input)
    await user.type(input, '책 50쪽 읽기{Enter}')
    expect(screen.getByText('책 50쪽 읽기')).toBeInTheDocument()
  })

  it('Esc로 수정을 취소한다', async () => {
    render(<App />)
    const user = await addTodo('청소')
    await user.click(screen.getByRole('button', { name: '수정' }))
    await user.type(screen.getByLabelText('할 일 수정'), ' 하기{Escape}')
    expect(screen.getByText('청소')).toBeInTheDocument()
  })

  it('빈 값으로 수정하면 원래 내용을 유지한다', async () => {
    render(<App />)
    const user = await addTodo('빨래')
    await user.dblClick(screen.getByText('빨래'))
    await user.clear(screen.getByLabelText('할 일 수정'))
    await user.keyboard('{Enter}')
    expect(screen.getByText('빨래')).toBeInTheDocument()
  })

  it('새로고침(재렌더링) 후에도 목록이 유지된다', async () => {
    const { unmount } = render(<App />)
    await addTodo('저장 확인')
    unmount()
    render(<App />)
    expect(screen.getByText('저장 확인')).toBeInTheDocument()
  })

  it("필터로 진행 중 / 완료 항목만 볼 수 있다", async () => {
    render(<App />)
    await addTodo("할 일 A")
    const user = await addTodo("할 일 B")
    // B만 완료 처리
    await user.click(screen.getAllByLabelText("완료")[1])

    await user.click(screen.getByRole("button", { name: "진행 중" }))
    expect(screen.getByText("할 일 A")).toBeInTheDocument()
    expect(screen.queryByText("할 일 B")).not.toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "완료" }))
    expect(screen.queryByText("할 일 A")).not.toBeInTheDocument()
    expect(screen.getByText("할 일 B")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "전체" }))
    expect(screen.getByText("할 일 A")).toBeInTheDocument()
    expect(screen.getByText("할 일 B")).toBeInTheDocument()
  })

  it("필터 결과가 없으면 안내 문구를 보여준다", async () => {
    render(<App />)
    const user = await addTodo("미완료 항목")
    await user.click(screen.getByRole("button", { name: "완료" }))
    expect(screen.getByText("완료한 할 일이 없어요.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "완료" })).toHaveAttribute("aria-pressed", "true")
  })

  it("완료 항목 지우기: 확인하면 완료된 항목만 삭제된다", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true)
    render(<App />)
    await addTodo("남길 항목")
    const user = await addTodo("지울 항목")
    // 완료 항목이 없으면 버튼이 보이지 않음
    expect(screen.queryByRole("button", { name: /완료 항목 지우기/ })).not.toBeInTheDocument()

    await user.click(screen.getAllByLabelText("완료")[1])
    await user.click(screen.getByRole("button", { name: "완료 항목 지우기 (1)" }))

    expect(confirm).toHaveBeenCalledWith("완료한 할 일 1개를 삭제할까요?")
    expect(screen.getByText("남길 항목")).toBeInTheDocument()
    expect(screen.queryByText("지울 항목")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /완료 항목 지우기/ })).not.toBeInTheDocument()
    confirm.mockRestore()
  })

  it("완료 항목 지우기: 취소하면 아무것도 삭제되지 않는다", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false)
    render(<App />)
    const user = await addTodo("완료한 일")
    await user.click(screen.getByLabelText("완료"))
    await user.click(screen.getByRole("button", { name: /완료 항목 지우기/ }))
    expect(screen.getByText("완료한 일")).toBeInTheDocument()
    confirm.mockRestore()
  })
})
