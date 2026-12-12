-- 자료별 토론 → 면접 → 리포트 연결

alter table public.practice_sessions
  add column if not exists source_document_id uuid
  references public.source_documents (id) on delete set null;

create index if not exists practice_sessions_source_document_idx
  on public.practice_sessions (source_document_id, user_id);

create table if not exists public.debate_turns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_document_id uuid not null references public.source_documents (id) on delete cascade,
  topic text not null,
  stance text not null check (stance in ('pro', 'con')),
  argument text not null,
  feedback_summary text not null,
  strengths text[] not null default '{}',
  improvements text[] not null default '{}',
  counter_argument text not null,
  created_at timestamptz not null default now()
);

create index if not exists debate_turns_document_idx
  on public.debate_turns (source_document_id, user_id, created_at desc);

alter table public.debate_turns enable row level security;

create policy "debate_turns_select_own"
  on public.debate_turns for select to authenticated
  using (auth.uid() = user_id);

create policy "debate_turns_insert_own"
  on public.debate_turns for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.source_documents d
      where d.id = source_document_id and d.user_id = auth.uid()
    )
  );
