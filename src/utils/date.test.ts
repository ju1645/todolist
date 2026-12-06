import { describe, expect, it } from 'vitest'
import { addDays, daysUntil, describeDue, toDateString } from './date'

describe('date utils', () => {
  it('toDateString은 로컬 날짜를 YYYY-MM-DD로 만든다', () => {
    expect(toDateString(new Date(2026, 0, 5, 1, 30))).toBe('2026-01-05')
  })

  it('addDays는 월/연도를 넘겨도 올바르다', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('daysUntil은 날짜 차이를 계산한다', () => {
    expect(daysUntil('2026-12-10', '2026-12-06')).toBe(4)
    expect(daysUntil('2026-12-01', '2026-12-06')).toBe(-5)
  })

  it('describeDue는 상태별 문구를 만든다', () => {
    const today = '2026-12-06' // 일요일
    expect(describeDue('2026-12-04', today)).toEqual({ label: '12/4 (금) · 2일 지남', status: 'overdue' })
    expect(describeDue('2026-12-06', today)).toEqual({ label: '12/6 (일) · 오늘', status: 'today' })
    expect(describeDue('2026-12-07', today)).toEqual({ label: '12/7 (월) · 내일', status: 'soon' })
    expect(describeDue('2026-12-09', today)).toEqual({ label: '12/9 (수) · 3일 남음', status: 'soon' })
    expect(describeDue('2026-12-20', today)).toEqual({ label: '12/20 (일)', status: 'later' })
  })
})
