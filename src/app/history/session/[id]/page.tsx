import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { getOwnSessionWithTurns } from '@/lib/practiceTurns';

export const instant = false;

type SessionPageProps = {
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

export default async function SessionHistoryPage({ params }: SessionPageProps) {
  const { id } = await params;
  const data = await getOwnSessionWithTurns(id);
  if (!data) {
    notFound();
  }

  const { session, turns } = data;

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
          {session.competency_name} 세션
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {formatWhen(session.created_at)} · {session.status === 'completed' ? '종료' : '진행 중'} ·
          최대 {session.max_turns}턴 · 기록 {turns.length}턴
        </p>

        <ol className="mt-8 space-y-6">
          {turns.map((turn) => (
            <li key={turn.id} className="border border-line bg-card p-5">
              <p className="text-xs font-semibold text-ink-soft">{turn.turn_index}턴</p>
              <h2 className="mt-2 text-sm font-semibold text-ink">질문</h2>
              <p className="mt-1 text-sm leading-6 text-ink">{turn.question}</p>
              <h2 className="mt-4 text-sm font-semibold text-ink">답변</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-soft">
                {turn.answer}
              </p>
              <h2 className="mt-4 text-sm font-semibold text-ink">피드백</h2>
              <p className="mt-1 text-sm leading-6 text-ink">{turn.feedback_summary}</p>
              <p className="mt-3 text-sm">
                <Link href={`/history/${turn.id}`} className="font-semibold text-accent">
                  이 턴 자세히
                </Link>
              </p>
            </li>
          ))}
        </ol>

        {turns.length === 0 ? (
          <p className="mt-8 text-sm text-ink-soft">이 세션에 저장된 턴이 없습니다.</p>
        ) : null}

        <p className="mt-8 text-sm">
          <Link href="/practice" className="font-semibold text-accent">
            다시 연습하기
          </Link>
        </p>
      </main>
    </div>
  );
}
