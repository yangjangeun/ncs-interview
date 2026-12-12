import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { getOwnPracticeTurn } from '@/lib/practiceTurns';

export const instant = false;

type HistoryDetailPageProps = {
  params: Promise<{ id: string }>;
};

function formatWhen(iso: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

export default async function HistoryDetailPage({ params }: HistoryDetailPageProps) {
  const { id } = await params;
  const turn = await getOwnPracticeTurn(id);
  if (!turn) {
    notFound();
  }

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>

      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <p className="text-sm">
          <Link href="/history" className="font-semibold text-accent">
            ← 목록
          </Link>
        </p>

        <h1 className="mt-4 font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          {turn.competency_name}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {formatWhen(turn.created_at)} · 모델 {turn.model}
          {turn.turn_index ? ` · ${turn.turn_index}턴` : ''}
        </p>
        {turn.session_id ? (
          <p className="mt-2 text-sm">
            <Link
              href={`/history/session/${turn.session_id}`}
              className="font-semibold text-accent"
            >
              같은 세션 전체 보기
            </Link>
          </p>
        ) : null}

        <section className="mt-8 space-y-6 border border-line bg-card p-6">
          <div>
            <h2 className="text-sm font-semibold text-ink">질문</h2>
            <p className="mt-2 text-sm leading-7 text-ink">{turn.question}</p>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink">내 답변</h2>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink-soft">
              {turn.answer}
            </p>
          </div>
          <div className="border-t border-line pt-6">
            <h2 className="text-sm font-semibold text-ink">연습용 피드백</h2>
            <p className="mt-2 font-[family-name:var(--font-display-kr)] text-xl font-semibold">
              {turn.feedback_summary}
            </p>
          </div>
          {turn.score_details ? (
            <div className="border border-line bg-wash p-4">
              <p className="text-sm font-semibold">
                답변 구조 채점{' '}
                <span className="text-xl text-accent">{turn.score_total}/100</span>
              </p>
              <p className="mt-2 text-sm text-ink-soft">
                구조 {turn.score_details.structure}/20 · 근거{' '}
                {turn.score_details.evidence}/20 · 직무연관{' '}
                {turn.score_details.jobRelevance}/20 · 공공성{' '}
                {turn.score_details.publicService}/20 · 명확성{' '}
                {turn.score_details.clarity}/20
              </p>
            </div>
          ) : null}
          <div>
            <h3 className="text-sm font-semibold text-ink">잘한 점</h3>
            <ul className="mt-2 space-y-1 text-sm leading-6 text-ink-soft">
              {turn.feedback_strengths.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">고칠 점</h3>
            <ul className="mt-2 space-y-1 text-sm leading-6 text-ink-soft">
              {turn.feedback_improvements.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">이어질 질문</h3>
            <p className="mt-2 text-sm leading-6 text-ink">{turn.follow_up_question}</p>
          </div>
          {turn.revised_answer ? (
            <div>
              <h3 className="text-sm font-semibold text-ink">수정 답변 제안</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink-soft">
                {turn.revised_answer}
              </p>
            </div>
          ) : null}
          <div>
            <h3 className="text-sm font-semibold text-ink">블라인드 점검</h3>
            {turn.blind_risks.length ? (
              <ul className="mt-2 text-sm leading-6 text-ink-soft">
                {turn.blind_risks.map((item) => <li key={item}>· {item}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">확인된 위험 표현이 없습니다.</p>
            )}
          </div>
          <p className="text-xs text-ink-soft">합격을 보장하거나 단정하지 않는 연습용 의견입니다.</p>
        </section>

        <p className="mt-6 text-sm">
          <Link href="/practice" className="font-semibold text-accent">
            다시 연습하기
          </Link>
        </p>
      </main>
    </div>
  );
}
