import { defineConfig, devices } from '@playwright/test'

// 실제 브라우저(Chromium)로 화면 동작을 검증하는 E2E 테스트 설정
export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL: 'http://localhost:5173',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // 개발 서버가 꺼져 있으면 자동으로 띄우고, 켜져 있으면 재사용
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
  },
})
