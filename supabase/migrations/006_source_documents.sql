-- 사용자 자료 + 비공개 원본 Storage

insert into storage.buckets (id, name, public, file_size_limit)
values ('source-documents', 'source-documents', false, 10485760)
on conflict (id) do update set public = false;

create table if not exists public.source_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('resume', 'cover_letter', 'job_posting', 'article', 'bill', 'other')),
  title text not null,
  organization text,
  target_role text,
  original_name text,
  storage_path text,
  mime_type text,
  extracted_text text not null,
  summary text,
  interview_question text,
  debate_topic text,
  pro_arguments text[] not null default '{}',
  con_arguments text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists source_documents_user_created_idx
  on public.source_documents (user_id, created_at desc);

alter table public.source_documents enable row level security;

create policy "source_documents_select_own"
  on public.source_documents for select to authenticated
  using (auth.uid() = user_id);

create policy "source_documents_insert_own"
  on public.source_documents for insert to authenticated
  with check (auth.uid() = user_id);

create policy "source_documents_update_own"
  on public.source_documents for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "source_documents_delete_own"
  on public.source_documents for delete to authenticated
  using (auth.uid() = user_id);

-- 경로는 반드시 {user_id}/{random-file-name}
create policy "source_files_select_own"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'source-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "source_files_insert_own"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'source-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "source_files_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'source-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
