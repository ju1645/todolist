// 우선순위
export type Priority = 'high' | 'medium' | 'low'

// 할 일 항목 타입
export interface Todo {
  id: string
  text: string
  done: boolean
  createdAt: number
  // 마감일 (YYYY-MM-DD, 선택)
  dueDate?: string
  // 우선순위 (예전에 저장된 항목엔 없을 수 있음 → 보통으로 취급)
  priority?: Priority
}
