# Todo App

간단한 할 일 관리 웹 앱입니다.

👉 **바로 사용하기: https://ju1645.github.io/todolist/** (PC·휴대폰 모두 가능)

> 로그인하지 않으면 할 일은 각 기기의 브라우저에만 저장됩니다.
> **로그인하면** PC·휴대폰 등 여러 기기에서 같은 할 일 목록을 실시간으로 동기화합니다.

## 기술 스택

- [React](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) (개발 서버 / 빌드)
- [oxlint](https://oxc.rs/) (린트)
- [Supabase](https://supabase.com/) (로그인 · 데이터베이스 · 실시간 동기화)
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
- [x] 로그인(이메일 + 비밀번호) 및 기기 간 실시간 동기화 (Supabase)
- [x] 오프라인 대기열 (인터넷이 끊겨도 변경 보관 후 자동 전송)
- [x] 다크모드 (기본 라이트, 버튼으로 전환)

## 시작하기

```bash
npm install     # 의존성 설치
npm run dev     # 개발 서버 실행 (http://localhost:5173)
npm run build   # 프로덕션 빌드
npm run lint    # 린트 검사
npm test        # 단위 테스트
npm run test:e2e  # 브라우저 E2E 테스트 (최초 1회: npx playwright install chromium)
```

## 로그인 / 동기화 설정 (Supabase)

설정하지 않아도 앱은 기기 저장 모드로 동작합니다. 동기화를 켜려면:

1. [supabase.com](https://supabase.com/)에서 프로젝트 생성
2. **SQL Editor**에 [`supabase/schema.sql`](supabase/schema.sql) 내용을 붙여넣고 실행
   (todos 테이블, 본인 데이터만 접근하는 보안 정책(RLS), 실시간 동기화 설정)
3. **Authentication → URL Configuration**
   - Site URL: `https://ju1645.github.io/todolist/`
   - Redirect URLs: `http://localhost:5173/**` 추가
4. 로컬 개발: `.env.example`을 `.env.local`로 복사해 URL·Publishable key 입력
5. 배포: 저장소 **Settings → Secrets and variables → Actions → Variables**에
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` 등록

> Publishable(anon) key는 브라우저에 공개되는 용도의 키이며, 데이터 보호는 RLS 정책이 담당합니다.
> `service_role` / secret key는 절대 앱이나 저장소에 넣지 마세요.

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
├── App.sync.test.tsx  # 로그인/동기화 테스트 (가짜 Supabase)
├── components/
│   ├── Header.tsx     # 상단 바 (동기화 상태, 테마, 계정 메뉴)
│   ├── LoginModal.tsx # 로그인 / 회원가입 창
│   └── Icons.tsx      # 아이콘
├── hooks/
│   ├── useAuth.ts     # 로그인 상태
│   ├── useTheme.ts    # 다크모드
│   └── useTodos.ts    # 할 일 목록 (기기 저장 ↔ 서버 저장 전환, 실시간 반영, 오프라인 대기열)
├── lib/
│   ├── supabase.ts    # Supabase 연결 (설정 없으면 비활성)
│   ├── todoRepo.ts    # 서버 저장소 (테이블 ↔ 앱 데이터 변환)
│   ├── pendingQueue.ts # 오프라인 대기열 · 마지막 목록 보관
│   └── localTodos.ts  # 기기 저장소 (localStorage)
├── test/
│   ├── setup.ts         # 테스트 공통 설정
│   └── fakeSupabase.ts  # 테스트용 가짜 Supabase
├── types/
│   └── todo.ts    # Todo 타입 정의
└── utils/
    ├── date.ts       # 마감일 날짜 계산
    ├── date.test.ts  # 날짜 계산 테스트
    ├── sort.ts       # 정렬 규칙
    └── sort.test.ts  # 정렬 테스트
e2e/
└── todo.spec.ts   # 브라우저 E2E 테스트
supabase/
└── schema.sql     # DB 테이블 · 보안 정책
```
