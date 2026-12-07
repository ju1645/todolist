# Todo App

간단한 할 일 관리 웹 앱입니다.

👉 **바로 사용하기: https://ju1645.github.io/todolist/** (PC·휴대폰 모두 가능)

> 할 일 데이터는 각 기기의 브라우저에만 저장됩니다. (PC와 휴대폰 간 동기화 없음)

## 기술 스택

- [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) (개발 서버 / 빌드)
- [oxlint](https://oxc.rs/) (린트)
- [Vitest](https://vitest.dev/) + Testing Library (단위 테스트)
- [Playwright](https://playwright.dev/) (브라우저 E2E 테스트)

## 주요 기능

- [x] 할 일 추가 / 삭제
- [x] 완료 체크
- [x] 브라우저(localStorage)에 자동 저장
- [x] 할 일 수정
- [x] 필터 (전체 / 진행 중 / 완료)
- [x] 완료 항목 한 번에 지우기
- [x] 마감일 (기본값 오늘, ◀ ▶ 버튼으로 하루씩 이동, 지남/오늘/임박 색상 표시)
- [x] 우선순위 (높음 / 보통 / 낮음)
- [x] 정렬 (최신순 / 우선순위순 / 마감일순, 선택 유지)

## 시작하기

```bash
npm install     # 의존성 설치
npm run dev     # 개발 서버 실행 (http://localhost:5173)
npm run build   # 프로덕션 빌드
npm run lint    # 린트 검사
npm test        # 단위 테스트
npm run test:e2e  # 브라우저 E2E 테스트 (최초 1회: npx playwright install chromium)
```

## 배포

`main` 브랜치에 push하면 GitHub Actions(`.github/workflows/deploy.yml`)가
린트 → 단위 테스트 → 빌드 후 GitHub Pages에 자동 배포합니다.

## 폴더 구조

```
src/
├── App.tsx        # 메인 화면
├── App.css
├── index.css      # 전역 스타일
├── main.tsx       # 진입점
├── App.test.tsx   # 단위 테스트
├── test/setup.ts  # 테스트 공통 설정
├── types/
│   └── todo.ts    # Todo 타입 정의
└── utils/
    ├── date.ts       # 마감일 날짜 계산
    ├── date.test.ts  # 날짜 계산 테스트
    ├── sort.ts       # 정렬 규칙
    └── sort.test.ts  # 정렬 테스트
e2e/
└── todo.spec.ts   # 브라우저 E2E 테스트
```
