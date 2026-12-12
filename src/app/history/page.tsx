import Link from 'next/link';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { listOwnPracticeTurns } from '@/lib/practiceTurns';

export const instant = false;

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

export default async function HistoryPage() {
  const turns = await listOwnPracticeTurns(40);

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>

      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <h1 className="font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          내 연습 기록
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          본인이 저장한 1문항 연습만 보입니다. 합격 여부가 아니라 연습용 피드백입니다.
        </p>

        {turns.length === 0 ? (
          <div className="mt-8 border border-line bg-card px-5 py-6 text-sm text-ink-soft">
            아직 기록이 없습니다.{' '}
            <Link href="/practice" className="font-semibold text-accent">
              연습하러 가기
            </Link>
          </div>
        ) : (
          <ul className="mt-8 divide-y divide-line border border-line bg-card">
            {turns.map((turn) => (
              <li key={turn.id}>
                <Link
                  href={`/history/${turn.id}`}
                  className="block px-5 py-4 transition hover:bg-wash"
                >
                  <p className="text-xs text-ink-soft">
                    {formatWhen(turn.created_at)}
                    {turn.turn_index ? ` · ${turn.turn_index}턴` : ''}
                  </p>
                  <p className="mt-1 font-semibold text-ink">{turn.competency_name}</p>
                  <p className="mt-1 line-clamp-2 text-sm leading-6 text-ink-soft">
                    {turn.feedback_summary}
                  </p>
                  {turn.session_id ? (
                    <p className="mt-2 text-xs font-semibold text-accent">세션 기록 있음</p>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
