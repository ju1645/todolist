import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // GitHub Pages는 https://ju1645.github.io/todolist/ 경로로 서비스되므로 빌드 시에만 base 지정
  base: command === 'build' ? '/todolist/' : '/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    include: ['src/**/*.test.{ts,tsx}'],
    // 테스트는 .env.local의 실제 Supabase에 연결하지 않도록 비워 둠 (동기화 테스트는 가짜 Supabase 사용)
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_KEY: '' },
  },
}))
