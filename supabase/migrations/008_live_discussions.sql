-- AI와 여러 턴을 주고받는 실시간 토론

create table if not exists public.discussion_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_document_id uuid references public.source_documents (id) on delete set null,
  category text not null,
  topic text not null,
  status text not null default 'active'
    check (status in ('active', 'completed')),
  max_user_turns integer not null default 8,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists discussion_sessions_user_created_idx
  on public.discussion_sessions (user_id, created_at desc);

create table if not exists public.discussion_turns (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.discussion_sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  sequence integer not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  analysis_summary text,
  strengths text[] not null default '{}',
  improvements text[] not null default '{}',
  question_type text,
  created_at timestamptz not null default now(),
  unique (session_id, sequence)
);

create index if not exists discussion_turns_session_sequence_idx
  on public.discussion_turns (session_id, sequence);

alter table public.discussion_sessions enable row level security;
alter table public.discussion_turns enable row level security;

create policy "discussion_sessions_select_own"
  on public.discussion_sessions for select to authenticated
  using (auth.uid() = user_id);

create policy "discussion_sessions_insert_own"
  on public.discussion_sessions for insert to authenticated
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

create policy "discussion_sessions_update_own"
  on public.discussion_sessions for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "discussion_turns_select_own"
  on public.discussion_turns for select to authenticated
  using (auth.uid() = user_id);

create policy "discussion_turns_insert_own"
  on public.discussion_turns for insert to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.discussion_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );
