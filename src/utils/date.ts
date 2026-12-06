// 마감일 관련 날짜 유틸
// 날짜는 시간대 문제를 피하기 위해 'YYYY-MM-DD' 문자열로 다룬다.

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

export type DueStatus = 'overdue' | 'today' | 'soon' | 'later'

// 로컬 시간 기준 오늘 날짜 (toISOString은 UTC라서 한국 시간 오전 9시 전엔 하루 밀림)
export function toDateString(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

// 'YYYY-MM-DD' 문자열에 일수를 더한 날짜
export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  return toDateString(new Date(y, m - 1, d + days))
}

// due - today 의 일수 차이
export function daysUntil(due: string, today: string): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((toUtc(due) - toUtc(today)) / 86_400_000)
}

// 화면에 보여줄 마감일 문구와 상태
export function describeDue(due: string, today: string): { label: string; status: DueStatus } {
  const [y, m, d] = due.split('-').map(Number)
  const weekday = WEEKDAYS[new Date(y, m - 1, d).getDay()]
  const base = `${m}/${d} (${weekday})`
  const diff = daysUntil(due, today)

  if (diff < 0) return { label: `${base} · ${-diff}일 지남`, status: 'overdue' }
  if (diff === 0) return { label: `${base} · 오늘`, status: 'today' }
  if (diff === 1) return { label: `${base} · 내일`, status: 'soon' }
  if (diff <= 3) return { label: `${base} · ${diff}일 남음`, status: 'soon' }
  return { label: base, status: 'later' }
}
