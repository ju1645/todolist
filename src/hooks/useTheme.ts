import { useEffect, useState } from 'react'

// 화면 테마: 라이트(기본) / 다크
export type Theme = 'light' | 'dark'

const THEME_KEY = 'todolist/theme'

// 저장값이 없거나 예전 'system' 값이면 라이트
const loadTheme = (): Theme => (localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light')

// <html data-theme="light|dark"> 로 적용 (index.html의 스크립트가 첫 화면 깜빡임을 막음)
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(loadTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }, [theme])

  const toggle = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))

  return { theme, toggle }
}
