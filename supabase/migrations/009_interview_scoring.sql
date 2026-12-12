-- 공공기관 면접 답변 구조 채점 + 블라인드 점검 + 수정 답변

alter table public.practice_turns
  add column if not exists score_total integer,
  add column if not exists score_details jsonb,
  add column if not exists blind_risks text[] not null default '{}',
  add column if not exists revised_answer text;

alter table public.practice_turns
  drop constraint if exists practice_turns_score_total_check;

alter table public.practice_turns
  add constraint practice_turns_score_total_check
  check (score_total is null or (score_total >= 0 and score_total <= 100));

comment on column public.practice_turns.score_details is
  '구조·근거·직무·공공성·명확성 각 20점의 연습용 평가';
comment on column public.practice_turns.blind_risks is
  '블라인드 채용에서 삭제·일반화가 필요한 표현. 개인정보를 추론하지 않음';
comment on column public.practice_turns.revised_answer is
  '사용자가 제시한 사실만 재구성한 수정 답변 예시';
