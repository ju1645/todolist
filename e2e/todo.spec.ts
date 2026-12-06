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

test("필터: 전체 / 진행 중 / 완료", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  const input = page.getByLabel("새 할 일")
  for (const text of ["보고서 쓰기", "메일 답장"]) {
    await input.fill(text)
    await input.press("Enter")
  }
  // 두 번째 항목 완료
  await page.getByRole("listitem").filter({ hasText: "메일 답장" }).getByLabel("완료").check()

  await page.getByRole("button", { name: "진행 중" }).click()
  await expect(page.getByText("보고서 쓰기")).toBeVisible()
  await expect(page.getByText("메일 답장")).toBeHidden()

  await page.getByRole("button", { name: "완료", exact: true }).click()
  await expect(page.getByText("보고서 쓰기")).toBeHidden()
  await expect(page.getByText("메일 답장")).toBeVisible()

  await page.getByRole("button", { name: "전체" }).click()
  await expect(page.getByRole("listitem")).toHaveCount(2)
})

test("완료 항목 한 번에 지우기", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  const input = page.getByLabel("새 할 일")
  for (const text of ["남길 일", "끝낸 일 1", "끝낸 일 2"]) {
    await input.fill(text)
    await input.press("Enter")
  }
  await page.getByRole("listitem").filter({ hasText: "끝낸 일 1" }).getByLabel("완료").check()
  await page.getByRole("listitem").filter({ hasText: "끝낸 일 2" }).getByLabel("완료").check()

  // 확인 창 자동 수락
  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: "완료 항목 지우기 (2)" }).click()

  await expect(page.getByRole("listitem")).toHaveCount(1)
  await expect(page.getByText("남길 일")).toBeVisible()
  await expect(page.getByRole("button", { name: /완료 항목 지우기/ })).toBeHidden()
})
