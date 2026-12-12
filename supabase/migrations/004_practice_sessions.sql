-- 연속 면접 세션 + 기존 practice_turns에 session 연결

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  competency_id text not null,
  competency_name text not null,
  status text not null default 'active'
    check (status in ('active', 'completed')),
  max_turns integer not null default 3,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists practice_sessions_user_created_idx
  on public.practice_sessions (user_id, created_at desc);

comment on table public.practice_sessions is
  'NCS 모의면접 연속 턴 세션. 합격 판정이 아닌 연습용입니다.';

alter table public.practice_sessions enable row level security;

drop policy if exists "practice_sessions_select_own" on public.practice_sessions;
create policy "practice_sessions_select_own"
  on public.practice_sessions
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "practice_sessions_insert_own" on public.practice_sessions;
create policy "practice_sessions_insert_own"
  on public.practice_sessions
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "practice_sessions_update_own" on public.practice_sessions;
create policy "practice_sessions_update_own"
  on public.practice_sessions
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.practice_turns
  add column if not exists session_id uuid references public.practice_sessions (id) on delete set null;

alter table public.practice_turns
  add column if not exists turn_index integer not null default 1;

create index if not exists practice_turns_session_idx
  on public.practice_turns (session_id, turn_index);
