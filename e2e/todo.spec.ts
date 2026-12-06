import { expect, test } from '@playwright/test'

test('할 일 추가 → 수정 → 완료 → 삭제', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  // 추가 (한글 입력)
  await page.getByLabel('새 할 일').fill('우유 사기')
  await page.getByLabel('새 할 일').press('Enter')
  await expect(page.getByText('우유 사기')).toBeVisible()

  // 더블클릭 수정
  await page.getByText('우유 사기').dblclick()
  await page.getByLabel('할 일 수정').fill('우유 2개 사기')
  await page.getByLabel('할 일 수정').press('Enter')
  await expect(page.getByText('우유 2개 사기')).toBeVisible()

  // 새로고침 후 유지
  await page.reload()
  await expect(page.getByText('우유 2개 사기')).toBeVisible()

  // 완료 체크
  await page.getByLabel('완료').check()
  await expect(page.getByText('남은 할 일 0개 / 전체 1개')).toBeVisible()

  // 삭제
  await page.getByRole('button', { name: '삭제' }).click()
  await expect(page.getByText('아직 할 일이 없어요.')).toBeVisible()
})
