import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { interviewerStyle, interviewTypeLabel } from '@/data/interviewModes';
import { computeNextStep, getOwnInterview } from '@/lib/mockInterviews';

import { InterviewRoom } from './InterviewRoom';

export const instant = false;

export default async function InterviewSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ retry?: string }>;
}) {
  const [{ id }, { retry: retryId }] = await Promise.all([params, searchParams]);
  const interview = await getOwnInterview(id);
  if (!interview) notFound();

  const { session, answers } = interview;
  const style = interviewerStyle(session.interviewer_style);
  const retryAnswer = retryId ? answers.find((answer) => answer.id === retryId) : undefined;
  const originalId = retryAnswer ? (retryAnswer.retry_of ?? retryAnswer.id) : null;
  const latestAttempt = retryAnswer
    ? ([...answers]
        .filter((answer) => answer.id === originalId || answer.retry_of === originalId)
        .sort((a, b) => b.sequence - a.sequence)[0] ?? retryAnswer)
    : null;
  const initialStep = session.status === 'completed' ? null : computeNextStep(session, answers);

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-accent">
              {interviewTypeLabel(session.interview_type)}
            </p>
            <h1 className="mt-1 font-[family-name:var(--font-display-kr)] text-2xl font-bold">
              {session.organization} 모의면접
            </h1>
          </div>
          {answers.length > 0 ? (
            <Link href={`/interview/${session.id}/report`} className="text-sm font-semibold text-accent">
              리포트
            </Link>
          ) : null}
        </div>

        <div className="mt-6">
          <InterviewRoom
            sessionId={session.id}
            organization={session.organization}
            targetRole={session.target_role}
            interviewerLabel={style.label}
            interviewerTitle={style.title}
            mode={retryAnswer ? 'practice' : session.mode}
            prepSeconds={session.prep_seconds}
            answerSeconds={session.answer_seconds}
            plan={session.question_plan}
            plannedCount={session.planned_count}
            initialStep={initialStep}
            initialRetry={
              retryAnswer && latestAttempt && originalId
                ? {
                    originalId,
                    question: retryAnswer.question,
                    questionIndex: retryAnswer.question_index,
                    previous: latestAttempt,
                  }
                : null
            }
          />
        </div>
      </main>
    </div>
  );
}
