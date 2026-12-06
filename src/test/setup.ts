// 테스트 공통 설정: jest-dom 매처 등록, 테스트마다 화면/저장소 초기화
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  localStorage.clear()
})
