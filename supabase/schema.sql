-- 할 일 테이블 + 보안 정책
-- Supabase 대시보드 → SQL Editor 에 붙여넣고 Run

create table if not exists public.todos (
  id          uuid primary key,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  text        text not null check (char_length(text) between 1 and 500),
  done        boolean not null default false,
  created_at  bigint not null,                 -- 앱에서 만든 시각 (ms), 정렬 기준
  due_date    date,                            -- 마감일 (선택)
  priority    text not null default 'medium' check (priority in ('high', 'medium', 'low')),
  updated_at  timestamptz not null default now()
);

create index if not exists todos_user_id_idx on public.todos (user_id);

-- Data API 접근 권한: 로그인한 사용자(authenticated)에게만 허용
-- (프로젝트 생성 시 "Grant API access to new tables automatically"를 끈 경우 필요)
revoke all on public.todos from anon;
grant select, insert, update, delete on public.todos to authenticated;

-- 행 단위 보안(RLS): 로그인한 본인의 할 일만 읽기/쓰기 가능
alter table public.todos enable row level security;

drop policy if exists "본인 할 일 조회" on public.todos;
drop policy if exists "본인 할 일 추가" on public.todos;
drop policy if exists "본인 할 일 수정" on public.todos;
drop policy if exists "본인 할 일 삭제" on public.todos;

create policy "본인 할 일 조회" on public.todos
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "본인 할 일 추가" on public.todos
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "본인 할 일 수정" on public.todos
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "본인 할 일 삭제" on public.todos
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 수정 시각 자동 갱신
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists todos_set_updated_at on public.todos;
create trigger todos_set_updated_at before update on public.todos
  for each row execute function public.set_updated_at();

-- 실시간 동기화: 다른 기기의 변경을 바로 받기
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'todos'
  ) then
    alter publication supabase_realtime add table public.todos;
  end if;
end $$;
