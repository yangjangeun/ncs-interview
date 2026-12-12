import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { interviewerStyle, interviewTypeLabel } from '@/data/interviewModes';
import { INTERVIEW_RUBRIC, RUBRIC_MAX_PER_ITEM, scoreBand } from '@/data/interviewRubric';
import { RECOMMENDED_CPM, RECOMMENDED_SECONDS } from '@/lib/interviewMetrics';
import { average, getOwnInterview } from '@/lib/mockInterviews';
import type { InterviewAnswerRow } from '@/types/database';

import { AnswerFeedback } from '../../AnswerFeedback';

export const instant = false;

function topRepeated(items: string[], limit: number): string[] {
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) ?? 0) + 1);
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([item]) => item);
}

export default async function InterviewReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const interview = await getOwnInterview(id);
  if (!interview) notFound();

  const { session, answers } = interview;
  const flow = answers.filter((answer) => answer.kind !== 'retry');
  const retries = answers.filter((answer) => answer.kind === 'retry');
  const overall = average(flow.map((answer) => answer.score_total));
  const band = overall !== null ? scoreBand(overall) : null;

  const criterionAverages = INTERVIEW_RUBRIC.map((criterion) => ({
    criterion,
    value: average(flow.map((answer) => answer.scores[criterion.key] ?? 0)) ?? 0,
  }));
  const weakest = [...criterionAverages].sort((a, b) => a.value - b.value)[0];
  const strongest = [...criterionAverages].sort((a, b) => b.value - a.value)[0];

  const durations = flow
    .map((answer) => answer.metrics.durationSeconds)
    .filter((value): value is number => value !== null);
  const speeds = flow
    .map((answer) => answer.metrics.charsPerMinute)
    .filter((value): value is number => value !== null);
  const avgDuration = average(durations);
  const avgSpeed = average(speeds);
  const totalFillers = flow.reduce((sum, answer) => sum + answer.metrics.fillerCount, 0);
  const numberRate = flow.length
    ? Math.round((flow.filter((answer) => answer.metrics.hasNumbers).length / flow.length) * 100)
    : 0;
  const repeatedImprovements = topRepeated(
    flow.flatMap((answer) => answer.improvements),
    4,
  );
  const blindRisks = [...new Set(answers.flatMap((answer) => answer.blind_risks))];

  const groups = session.question_plan.map((item, index) => ({
    item,
    index,
    answers: flow.filter((answer) => answer.question_index === index),
  }));

  function bestRetryFor(answer: InterviewAnswerRow): InterviewAnswerRow | null {
    const attempts = retries.filter((retry) => retry.retry_of === answer.id);
    if (attempts.length === 0) return null;
    return attempts.reduce((best, current) => (current.score_total > best.score_total ? current : best));
  }

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-4xl px-6 pb-16">
        <p className="text-sm font-semibold text-accent">
          {interviewTypeLabel(session.interview_type)} · {interviewerStyle(session.interviewer_style).label}
        </p>
        <h1 className="mt-1 font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          {session.organization} {session.target_role} 모의면접 리포트
        </h1>
        <p className="mt-2 text-xs text-ink-soft">
          {new Date(session.created_at).toLocaleString('ko-KR')} · 점수는 공개 채점 기준표에 따른 연습용
          지표이며 실제 합격 여부를 뜻하지 않습니다.
        </p>

        {flow.length === 0 ? (
          <div className="mt-8 border border-line bg-card p-6 text-sm">
            아직 답변이 없습니다.{' '}
            <Link href={`/interview/${session.id}`} className="font-semibold text-accent">
              면접 이어가기
            </Link>
          </div>
        ) : (
          <>
            <section className="mt-8 grid gap-4 sm:grid-cols-3">
              <div className="border border-line bg-card p-5 sm:col-span-1">
                <p className="text-xs text-ink-soft">평균 점수 ({flow.length}개 답변)</p>
                <p className="mt-1 text-5xl font-bold">
                  {overall}
                  <span className="text-base font-normal text-ink-soft"> / 100</span>
                </p>
                {band ? <p className={`mt-1 font-semibold ${band.tone}`}>{band.label}</p> : null}
                <p className="mt-2 text-xs text-ink-soft">
                  구간: 85↑ 우수 · 70↑ 양호 · 55↑ 보완 필요 · 그 아래 집중 보완
                </p>
              </div>
              <div className="space-y-3 border border-line bg-card p-5 sm:col-span-2">
                {criterionAverages.map(({ criterion, value }) => (
                  <div key={criterion.key}>
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">{criterion.label}</span>
                      <span>
                        {value} / {RUBRIC_MAX_PER_ITEM}
                      </span>
                    </div>
                    <div className="mt-1 h-2 bg-wash">
                      <div
                        className="h-2 bg-accent"
                        style={{ width: `${(value / RUBRIC_MAX_PER_ITEM) * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="border border-accent bg-card p-5">
                <p className="text-sm font-semibold">가장 먼저 올릴 항목: {weakest?.criterion.label}</p>
                <p className="mt-2 text-sm leading-6">{weakest?.criterion.tip}</p>
                <p className="mt-2 text-xs text-ink-soft">
                  강점 항목은 {strongest?.criterion.label}입니다. 강점은 유지하고 약점 한 가지에 집중하는
                  것이 점수를 가장 빨리 올립니다.
                </p>
              </div>
              <div className="border border-line bg-card p-5">
                <p className="text-sm font-semibold">말하기 습관 (객관 지표)</p>
                <ul className="mt-2 space-y-1 text-sm">
                  <li>
                    평균 답변 시간 {avgDuration !== null ? `${avgDuration}초` : '측정 안 됨'}{' '}
                    <span className="text-xs text-ink-soft">
                      (권장 {RECOMMENDED_SECONDS.min}~{RECOMMENDED_SECONDS.max}초)
                    </span>
                  </li>
                  <li>
                    평균 말 속도 {avgSpeed !== null ? `분당 ${avgSpeed}자` : '측정 안 됨'}{' '}
                    <span className="text-xs text-ink-soft">
                      (권장 {RECOMMENDED_CPM.min}~{RECOMMENDED_CPM.max}자)
                    </span>
                  </li>
                  <li>군말 합계 {totalFillers}회</li>
                  <li>수치 근거를 넣은 답변 {numberRate}%</li>
                </ul>
              </div>
            </section>

            {repeatedImprovements.length > 0 ? (
              <section className="mt-6 border border-line bg-card p-5">
                <p className="text-sm font-semibold">반복해서 지적된 점</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
                  {repeatedImprovements.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            {blindRisks.length > 0 ? (
              <section className="mt-6 border border-line bg-wash p-5 text-sm">
                <p className="font-semibold">블라인드 채용 주의 표현</p>
                <ul className="mt-2 list-disc pl-5 leading-6">
                  {blindRisks.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section className="mt-10 space-y-8">
              <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
                문항별 상세
              </h2>
              {groups
                .filter((group) => group.answers.length > 0)
                .map((group) => (
                  <article key={group.index} className="space-y-4 border border-line bg-card p-6">
                    <div>
                      <p className="text-xs text-ink-soft">
                        질문 {group.index + 1} · {group.item.competency}
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">의도: {group.item.intent}</p>
                    </div>
                    {group.answers.map((answer) => {
                      const best = bestRetryFor(answer);
                      return (
                        <div key={answer.id} className="space-y-4 border-t border-line pt-4">
                          <p className="font-semibold leading-7">
                            {answer.kind === 'follow_up' ? '꼬리질문 · ' : ''}
                            {answer.question}
                          </p>
                          <AnswerFeedback answer={answer} />
                          {best ? (
                            <div className="border border-line bg-paper p-4 text-sm">
                              <p className="font-semibold">
                                다시 답하기 최고 {best.score_total}점 ({best.score_total - answer.score_total >= 0 ? '+' : ''}
                                {best.score_total - answer.score_total}점)
                              </p>
                              <p className="mt-1 text-ink-soft">{best.summary}</p>
                            </div>
                          ) : null}
                          <Link
                            href={`/interview/${session.id}?retry=${answer.id}`}
                            className="inline-block border border-accent px-4 py-2 text-sm font-semibold text-accent"
                          >
                            이 질문 다시 답하기
                          </Link>
                        </div>
                      );
                    })}
                  </article>
                ))}
            </section>
          </>
        )}

        <div className="mt-10 flex flex-wrap gap-3">
          {session.status === 'active' ? (
            <Link
              href={`/interview/${session.id}`}
              className="bg-accent px-5 py-3 text-sm font-semibold text-white"
            >
              면접 이어가기
            </Link>
          ) : null}
          <Link
            href={`/interview${session.source_document_id ? `?document=${session.source_document_id}` : ''}`}
            className="border border-line px-5 py-3 text-sm font-semibold"
          >
            새 질문으로 다시 면접
          </Link>
        </div>
      </main>
    </div>
  );
}
