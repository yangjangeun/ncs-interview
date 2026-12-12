-- 연습용 가상 지원 요약 (실명·주민번호 없음). profiles 확장.

alter table public.profiles
  add column if not exists target_org text,
  add column if not exists target_role text,
  add column if not exists experience_summary text,
  add column if not exists motivation text;

comment on column public.profiles.target_org is '연습용 지원 기관(가상 가능)';
comment on column public.profiles.target_role is '연습용 지원 직무';
comment on column public.profiles.experience_summary is '연습용 경험 요약';
comment on column public.profiles.motivation is '연습용 지원 동기';
