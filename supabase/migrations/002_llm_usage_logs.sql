-- LLM 사용량 로그 + RLS (본인만 조회/추가)

create table if not exists public.llm_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  model text not null,
  purpose text not null,
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  created_at timestamptz not null default now()
);

create index if not exists llm_usage_logs_user_created_idx
  on public.llm_usage_logs (user_id, created_at desc);

comment on table public.llm_usage_logs is
  'LLM 호출 메타데이터. 프롬프트·응답 원문·API 키는 저장하지 않습니다.';

alter table public.llm_usage_logs enable row level security;

drop policy if exists "llm_usage_select_own" on public.llm_usage_logs;
create policy "llm_usage_select_own"
  on public.llm_usage_logs
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "llm_usage_insert_own" on public.llm_usage_logs;
create policy "llm_usage_insert_own"
  on public.llm_usage_logs
  for insert
  to authenticated
  with check (auth.uid() = user_id);

-- 수정·삭제는 앱에서 허용하지 않음 (정책 없음)
