-- 실전 모의면접: 세션(문항 계획) + 답변(항목별 점수·근거·객관 지표)

create table if not exists public.interview_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_document_id uuid references public.source_documents (id) on delete set null,
  organization text not null,
  target_role text not null,
  interview_type text not null
    check (interview_type in ('competency', 'job', 'situation', 'policy', 'executive', 'mixed')),
  interviewer_style text not null
    check (interviewer_style in ('practical', 'executive', 'pressure')),
  mode text not null check (mode in ('real', 'practice')),
  question_plan jsonb not null default '[]',
  planned_count integer not null check (planned_count between 1 and 20),
  max_follow_ups integer not null default 1 check (max_follow_ups between 0 and 3),
  prep_seconds integer not null default 30,
  answer_seconds integer not null default 90,
  status text not null default 'active' check (status in ('active', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists interview_sessions_user_created_idx
  on public.interview_sessions (user_id, created_at desc);

create table if not exists public.interview_answers (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.interview_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  sequence integer not null,
  question_index integer not null,
  kind text not null check (kind in ('main', 'follow_up', 'retry')),
  retry_of uuid references public.interview_answers (id) on delete set null,
  question text not null,
  answer text not null,
  duration_seconds integer,
  metrics jsonb not null default '{}',
  score_total integer not null check (score_total between 0 and 100),
  scores jsonb not null,
  rationales jsonb not null default '{}',
  summary text not null,
  strengths text[] not null default '{}',
  improvements text[] not null default '{}',
  blind_risks text[] not null default '{}',
  revised_answer text not null,
  model_answer_points text[] not null default '{}',
  follow_up_question text,
  created_at timestamptz not null default now(),
  unique (session_id, sequence)
);

create index if not exists interview_answers_session_sequence_idx
  on public.interview_answers (session_id, sequence);

comment on table public.interview_answers is
  '연습용 채점 결과. 음성 파일은 저장하지 않고 텍스트 답변만 저장합니다.';

alter table public.interview_sessions enable row level security;
alter table public.interview_answers enable row level security;

drop policy if exists "interview_sessions_select_own" on public.interview_sessions;
create policy "interview_sessions_select_own"
  on public.interview_sessions for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "interview_sessions_insert_own" on public.interview_sessions;
create policy "interview_sessions_insert_own"
  on public.interview_sessions for insert to authenticated
  with check (
    auth.uid() = user_id
    and (
      source_document_id is null
      or exists (
        select 1 from public.source_documents d
        where d.id = source_document_id and d.user_id = auth.uid()
      )
    )
  );

drop policy if exists "interview_sessions_update_own" on public.interview_sessions;
create policy "interview_sessions_update_own"
  on public.interview_sessions for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "interview_answers_select_own" on public.interview_answers;
create policy "interview_answers_select_own"
  on public.interview_answers for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "interview_answers_insert_own" on public.interview_answers;
create policy "interview_answers_insert_own"
  on public.interview_answers for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.interview_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );
