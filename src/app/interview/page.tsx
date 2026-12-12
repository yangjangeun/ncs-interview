import Link from 'next/link';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { usageLimits } from '@/config/limits';
import { INTERVIEW_TYPES, INTERVIEWER_STYLES, interviewTypeLabel } from '@/data/interviewModes';
import { INTERVIEW_RUBRIC, scoreBand } from '@/data/interviewRubric';
import { SAMPLE_CANDIDATE } from '@/data/sampleCandidate';
import { listOwnDocuments } from '@/lib/documents';
import { listOwnInterviewSessions, resolveInterviewUserId } from '@/lib/mockInterviews';
import { getOwnProfile } from '@/lib/supabase/server';
import { getUsageSnapshot } from '@/lib/usage';

import { InterviewSetupForm } from './InterviewSetupForm';

export const instant = false;

export default async function InterviewPage({
  searchParams,
}: {
  searchParams: Promise<{ document?: string }>;
}) {
  const { document: initialDocumentId } = await searchParams;
  const userId = await resolveInterviewUserId();
  const [documents, sessions, profile, usage] = await Promise.all([
    listOwnDocuments(),
    listOwnInterviewSessions(),
    getOwnProfile(),
    getUsageSnapshot(userId ?? ''),
  ]);
  const initialDocument = documents.find((document) => document.id === initialDocumentId);
  const defaultOrganization =
    initialDocument?.organization || profile?.target_org || SAMPLE_CANDIDATE.targetOrg;
  const defaultRole =
    initialDocument?.target_role || profile?.target_role || SAMPLE_CANDIDATE.targetRole;
  const scored = sessions.filter((session) => session.averageScore !== null).reverse();

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-4xl px-6 pb-16">
        <p className="text-sm font-semibold text-accent">메인 · 무료</p>
        <h1 className="mt-1 font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          공공기관 실전 모의면접
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          면접관이 질문을 소리 내어 읽고, 준비 시간과 답변 시간이 흐릅니다. 말로 답하면 받아 적고,
          모호한 부분은 꼬리질문으로 파고듭니다. 끝나면 공개된 채점 기준표에 따라 항목별 점수와
          근거, 고득점 답변 요소, 내 사실만으로 다시 쓴 답변을 리포트로 드립니다.
        </p>

        <div className="mt-8">
          <InterviewSetupForm
            defaultOrganization={defaultOrganization}
            defaultRole={defaultRole}
            initialDocumentId={initialDocument?.id}
            documents={documents.map((document) => ({
              id: document.id,
              title: document.title,
              kind: document.kind,
              organization: document.organization,
              targetRole: document.target_role,
            }))}
            types={INTERVIEW_TYPES.map(({ id, label, description }) => ({ id, label, description }))}
            styles={INTERVIEWER_STYLES.map(({ id, label, title }) => ({ id, label, title }))}
            maxQuestions={usageLimits.interviewMaxQuestions}
            maxFollowUps={usageLimits.interviewMaxFollowUps}
            dailyRemaining={usage.dailyRemaining}
          />
        </div>

        <section className="mt-12">
          <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
            내 점수 추이
          </h2>
          {scored.length === 0 ? (
            <p className="mt-4 border border-line bg-card p-5 text-sm text-ink-soft">
              첫 모의면접을 마치면 회차별 평균 점수가 여기에 쌓입니다.
            </p>
          ) : (
            <div className="mt-4 border border-line bg-card p-5">
              <div className="flex h-40 items-end gap-2">
                {scored.map((session) => (
                  <Link
                    key={session.id}
                    href={`/interview/${session.id}/report`}
                    className="group flex flex-1 flex-col items-center justify-end gap-1"
                    title={`${session.organization} · ${session.averageScore}점`}
                  >
                    <span className="text-xs font-semibold">{session.averageScore}</span>
                    <span
                      className="w-full max-w-10 bg-accent group-hover:bg-accent-deep"
                      style={{ height: `${Math.max(4, session.averageScore ?? 0)}%` }}
                    />
                  </Link>
                ))}
              </div>
              <p className="mt-3 text-xs text-ink-soft">
                왼쪽이 오래된 회차입니다. 막대를 누르면 해당 리포트로 이동합니다.
              </p>
            </div>
          )}

          {sessions.length > 0 ? (
            <ul className="mt-4 divide-y divide-line border border-line bg-card">
              {sessions.map((session) => (
                <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <div>
                    <p className="text-xs text-ink-soft">
                      {new Date(session.created_at).toLocaleDateString('ko-KR')} ·{' '}
                      {interviewTypeLabel(session.interview_type)} ·{' '}
                      {session.status === 'active' ? '진행 중' : '완료'}
                    </p>
                    <p className="mt-1 font-semibold">
                      {session.organization} · {session.target_role}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    {session.averageScore !== null ? (
                      <span className={scoreBand(session.averageScore).tone}>
                        평균 {session.averageScore}점 · {scoreBand(session.averageScore).label}
                      </span>
                    ) : null}
                    <Link
                      href={
                        session.status === 'active'
                          ? `/interview/${session.id}`
                          : `/interview/${session.id}/report`
                      }
                      className="font-semibold text-accent"
                    >
                      {session.status === 'active' ? '이어서 하기' : '리포트'}
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        <section className="mt-12">
          <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
            공개 채점 기준표 (항목당 20점, 총 100점)
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            AI는 아래 기준 문장과 답변을 대조해 점수를 매기고, 근거가 된 답변 문장을 인용합니다.
            점수는 연습용 지표이며 실제 합격 여부를 뜻하지 않습니다.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {INTERVIEW_RUBRIC.map((criterion) => (
              <div key={criterion.key} className="border border-line bg-card p-5">
                <p className="font-semibold">{criterion.label}</p>
                <p className="mt-1 text-sm text-ink-soft">{criterion.description}</p>
                <ul className="mt-3 space-y-1 text-xs leading-5">
                  {criterion.anchors.map((anchor) => (
                    <li key={anchor.range}>
                      <span className="font-semibold">{anchor.range}점</span> {anchor.text}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
