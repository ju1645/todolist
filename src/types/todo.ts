// 할 일 항목 타입
export interface Todo {
  id: string
  text: string
  done: boolean
  createdAt: number
  // 마감일 (YYYY-MM-DD, 선택)
  dueDate?: string
}
