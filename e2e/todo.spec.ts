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

test("마감일 지정 및 수정", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  // 내일 날짜 (브라우저 로컬 시간 기준)
  const tomorrow = await page.evaluate(() => {
    const d = new Date()
    d.setDate(d.getDate() + 1)
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
  })

  await page.getByLabel("새 할 일").fill("치과 예약")
  await page.getByLabel("마감일", { exact: true }).fill(tomorrow)
  await page.getByRole("button", { name: "추가" }).click()
  await expect(page.getByText(/📅.*내일/)).toBeVisible()

  // 새로고침 후에도 마감일 유지
  await page.reload()
  await expect(page.getByText(/📅.*내일/)).toBeVisible()

  // 수정 모드에서 마감일 제거
  await page.getByRole("button", { name: "수정" }).click()
  await page.getByLabel("마감일 수정", { exact: true }).fill("")
  await page.getByLabel("할 일 수정").press("Enter")
  await expect(page.getByText(/📅/)).toBeHidden()
  await expect(page.getByText("치과 예약")).toBeVisible()
})

test("마감일 화살표 버튼", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  await page.getByLabel("새 할 일").fill("화살표 테스트")
  await page.getByRole("button", { name: "마감일 하루 후" }).click()
  await page.getByRole("button", { name: "추가" }).click()
  await expect(page.getByText(/📅.*내일/)).toBeVisible()

  // 수정 모드: 화살표 클릭 후에도 수정 모드 유지 → Enter로 저장
  await page.getByRole("button", { name: "수정" }).click()
  await page.getByRole("button", { name: "마감일 수정 하루 전" }).click()
  await expect(page.getByLabel("할 일 수정")).toBeVisible()
  await page.getByLabel("할 일 수정").press("Enter")
  await expect(page.getByText(/📅.*오늘/)).toBeVisible()
})

test("우선순위 지정 및 우선순위순 정렬", async ({ page }) => {
  await page.goto("/")
  await page.evaluate(() => localStorage.clear())
  await page.reload()

  const input = page.getByLabel("새 할 일")
  for (const [text, priority] of [["나중에 할 일", "low"], ["보통 할 일", "medium"], ["급한 일", "high"]]) {
    await page.getByLabel("우선순위", { exact: true }).selectOption(priority)
    await input.fill(text)
    await input.press("Enter")
  }
  await expect(page.locator(".priority-high", { hasText: "높음" })).toBeVisible()

  await page.getByLabel("정렬").selectOption("priority")
  await expect(page.locator(".todo-text")).toHaveText(["급한 일", "보통 할 일", "나중에 할 일"])

  // 새로고침 후에도 정렬 유지
  await page.reload()
  await expect(page.locator(".todo-text")).toHaveText(["급한 일", "보통 할 일", "나중에 할 일"])
  await page.evaluate(() => localStorage.clear())
})
