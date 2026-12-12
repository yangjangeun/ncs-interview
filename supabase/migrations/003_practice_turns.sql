-- 1문항 연습 기록 + RLS (본인만 조회/추가)

create table if not exists public.practice_turns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  competency_id text not null,
  competency_name text not null,
  question text not null,
  answer text not null,
  feedback_summary text not null,
  feedback_strengths text[] not null default '{}',
  feedback_improvements text[] not null default '{}',
  follow_up_question text not null,
  model text not null,
  created_at timestamptz not null default now()
);

create index if not exists practice_turns_user_created_idx
  on public.practice_turns (user_id, created_at desc);

comment on table public.practice_turns is
  '모의면접 1문항 기록. 합격 판정이 아닌 연습용 피드백만 저장합니다.';

alter table public.practice_turns enable row level security;

drop policy if exists "practice_turns_select_own" on public.practice_turns;
create policy "practice_turns_select_own"
  on public.practice_turns
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "practice_turns_insert_own" on public.practice_turns;
create policy "practice_turns_insert_own"
  on public.practice_turns
  for insert
  to authenticated
  with check (auth.uid() = user_id);
