import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { addDays, toDateString } from './utils/date'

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

  it('최신순: 새로 추가한 할 일이 맨 위에 온다', async () => {
    render(<App />)
    await addTodo('첫 번째')
    await addTodo('두 번째')
    await addTodo('세 번째')
    const texts = screen.getAllByRole('listitem').map((li) => li.querySelector('.todo-text')!.textContent)
    expect(texts).toEqual(['세 번째', '두 번째', '첫 번째'])
    expect(screen.getByLabelText('정렬')).toHaveValue('created')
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
    // B만 완료 처리 (최신순이라 맨 위)
    await user.click(screen.getAllByLabelText("완료")[0])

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

    // "지울 항목"(나중 추가)이 최신순으로 맨 위
    await user.click(screen.getAllByLabelText("완료")[0])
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

  it("마감일을 지정해서 추가하면 날짜가 표시된다", async () => {
    render(<App />)
    const user = userEvent.setup()
    const tomorrow = addDays(toDateString(), 1)
    await user.type(screen.getByLabelText("새 할 일"), "발표 준비")
    // date input은 type 대신 값을 직접 지정
    const due = screen.getByLabelText("마감일") as HTMLInputElement
    fireEvent.change(due, { target: { value: tomorrow } })
    await user.click(screen.getByRole("button", { name: "추가" }))

    expect(screen.getByText(/📅.*내일/)).toHaveClass("due-soon")
    // 추가 후 마감일 입력칸은 다시 오늘로
    expect(due.value).toBe(toDateString())
  })

  it("지난 마감일은 강조되고, 완료하면 강조가 사라진다", async () => {
    const yesterday = addDays(toDateString(), -1)
    localStorage.setItem(
      "todolist/todos",
      JSON.stringify([{ id: "1", text: "세금 내기", done: false, createdAt: 0, dueDate: yesterday }]),
    )
    const user = userEvent.setup()
    render(<App />)
    expect(screen.getByText(/📅.*1일 지남/)).toHaveClass("due-overdue")
    await user.click(screen.getByLabelText("완료"))
    expect(screen.getByText(/📅.*1일 지남/)).toHaveClass("due-later")
  })

  it("수정 모드에서 마감일을 바꾸거나 지울 수 있다", async () => {
    const today = toDateString()
    localStorage.setItem(
      "todolist/todos",
      JSON.stringify([{ id: "1", text: "보고서", done: false, createdAt: 0 }]),
    )
    const user = userEvent.setup()
    render(<App />)
    expect(screen.queryByText(/📅/)).not.toBeInTheDocument()

    // 마감일 추가 (텍스트 → 날짜 입력칸으로 포커스 이동해도 수정 모드 유지)
    await user.click(screen.getByRole("button", { name: "수정" }))
    await user.click(screen.getByLabelText("마감일 수정"))
    expect(screen.getByLabelText("할 일 수정")).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("마감일 수정"), { target: { value: today } })
    await user.keyboard("{Enter}")
    expect(screen.getByText(/📅.*오늘/)).toHaveClass("due-today")

    // 마감일 삭제
    await user.click(screen.getByRole("button", { name: "수정" }))
    fireEvent.change(screen.getByLabelText("마감일 수정"), { target: { value: "" } })
    await user.type(screen.getByLabelText("할 일 수정"), "{Enter}")
    expect(screen.queryByText(/📅/)).not.toBeInTheDocument()
    expect(screen.getByText("보고서")).toBeInTheDocument()
  })

  it("마감일 기본값은 오늘이고, 지우면 마감일 없이 추가된다", async () => {
    render(<App />)
    const user = userEvent.setup()
    const due = screen.getByLabelText("마감일") as HTMLInputElement
    expect(due.value).toBe(toDateString())

    // 기본값 그대로 추가 → 오늘
    await addTodo("기본값 항목")
    expect(screen.getByText(/📅.*오늘/)).toBeInTheDocument()

    // 마감일 지우고 추가 → 날짜 표시 없음
    fireEvent.change(due, { target: { value: "" } })
    await user.type(screen.getByLabelText("새 할 일"), "마감일 없음{Enter}")
    expect(screen.getAllByText(/📅/)).toHaveLength(1)
  })

  it("화살표 버튼으로 마감일을 하루씩 옮길 수 있다", async () => {
    render(<App />)
    const user = userEvent.setup()
    const today = toDateString()
    const due = screen.getByLabelText("마감일") as HTMLInputElement

    await user.click(screen.getByRole("button", { name: "마감일 하루 후" }))
    expect(due.value).toBe(addDays(today, 1))
    await user.click(screen.getByRole("button", { name: "마감일 하루 후" }))
    expect(due.value).toBe(addDays(today, 2))
    await user.click(screen.getByRole("button", { name: "마감일 하루 전" }))
    await user.click(screen.getByRole("button", { name: "마감일 하루 전" }))
    await user.click(screen.getByRole("button", { name: "마감일 하루 전" }))
    expect(due.value).toBe(addDays(today, -1))

    // 비어 있을 때는 오늘 기준으로 이동
    fireEvent.change(due, { target: { value: "" } })
    await user.click(screen.getByRole("button", { name: "마감일 하루 후" }))
    expect(due.value).toBe(addDays(today, 1))
  })

  it("수정 모드에서 화살표를 눌러도 수정 모드가 유지된다", async () => {
    const today = toDateString()
    localStorage.setItem(
      "todolist/todos",
      JSON.stringify([{ id: "1", text: "회의", done: false, createdAt: 0, dueDate: today }]),
    )
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole("button", { name: "수정" }))
    await user.click(screen.getByRole("button", { name: "마감일 수정 하루 후" }))
    expect(screen.getByLabelText("할 일 수정")).toBeInTheDocument()
    expect(screen.getByLabelText("마감일 수정")).toHaveValue(addDays(today, 1))
    await user.type(screen.getByLabelText("할 일 수정"), "{Enter}")
    expect(screen.getByText(/📅.*내일/)).toBeInTheDocument()
  })

  it("우선순위를 골라 추가하면 배지가 표시되고, 보통은 표시하지 않는다", async () => {
    render(<App />)
    const user = userEvent.setup()
    await user.selectOptions(screen.getByLabelText("우선순위"), "high")
    await addTodo("급한 일")
    // 추가 후 우선순위는 다시 보통으로
    expect(screen.getByLabelText("우선순위")).toHaveValue("medium")
    await addTodo("평범한 일")

    expect(screen.getByText("높음", { selector: "span" })).toHaveClass("priority-high")
    expect(screen.getAllByText(/높음|낮음/, { selector: "span" })).toHaveLength(1)
  })

  it("수정 모드에서 우선순위를 바꿀 수 있다", async () => {
    localStorage.setItem(
      "todolist/todos",
      JSON.stringify([{ id: "1", text: "예전 항목", done: false, createdAt: 0 }]),
    )
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole("button", { name: "수정" }))
    // 우선순위 없던 예전 항목은 보통으로 열림
    expect(screen.getByLabelText("우선순위 수정")).toHaveValue("medium")
    await user.selectOptions(screen.getByLabelText("우선순위 수정"), "low")
    // 선택 박스로 포커스가 옮겨가도 수정 모드 유지
    expect(screen.getByLabelText("할 일 수정")).toBeInTheDocument()
    await user.type(screen.getByLabelText("할 일 수정"), "{Enter}")
    expect(screen.getByText("낮음", { selector: "span" })).toHaveClass("priority-low")
  })

  it("정렬을 바꾸면 순서가 바뀌고, 선택이 저장된다", async () => {
    localStorage.setItem(
      "todolist/todos",
      JSON.stringify([
        { id: "1", text: "낮은 일", done: false, createdAt: 1, priority: "low", dueDate: "2026-01-01" },
        { id: "2", text: "높은 일", done: false, createdAt: 2, priority: "high", dueDate: "2026-12-31" },
        { id: "3", text: "보통 일", done: false, createdAt: 3 },
      ]),
    )
    const user = userEvent.setup()
    const { unmount } = render(<App />)
    const texts = () => screen.getAllByRole("listitem").map((li) => li.querySelector(".todo-text")!.textContent)

    // 기본은 최신순
    expect(texts()).toEqual(["보통 일", "높은 일", "낮은 일"])
    await user.selectOptions(screen.getByLabelText("정렬"), "priority")
    expect(texts()).toEqual(["높은 일", "보통 일", "낮은 일"])
    await user.selectOptions(screen.getByLabelText("정렬"), "due")
    expect(texts()).toEqual(["낮은 일", "높은 일", "보통 일"])

    // 다시 열어도 정렬 선택 유지
    await user.selectOptions(screen.getByLabelText("정렬"), "priority")
    unmount()
    render(<App />)
    expect(screen.getByLabelText("정렬")).toHaveValue("priority")
    expect(texts()).toEqual(["높은 일", "보통 일", "낮은 일"])
  })

  it("마감일 칸 옆에 한국어 날짜 미리보기가 표시된다 (#6)", async () => {
    render(<App />)
    const user = userEvent.setup()
    const preview = () => document.querySelector(".due-preview")!.textContent
    expect(preview()).toMatch(/· 오늘$/)
    await user.click(screen.getByRole("button", { name: "마감일 하루 후" }))
    expect(preview()).toMatch(/^\d+\/\d+ \([일월화수목금토]\) · 내일$/)
    fireEvent.change(screen.getByLabelText("마감일"), { target: { value: "" } })
    expect(preview()).toBe("마감일 없음")
  })
})
