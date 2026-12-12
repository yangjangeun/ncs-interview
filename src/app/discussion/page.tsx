import Link from 'next/link';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { listOwnDiscussionSessions } from '@/lib/discussions';
import { listOwnDocuments } from '@/lib/documents';

import { DiscussionStartForm } from './DiscussionStartForm';

export const instant = false;

export default async function DiscussionPage({
  searchParams,
}: {
  searchParams: Promise<{ document?: string }>;
}) {
  const { document: initialDocumentId } = await searchParams;
  const [documents, sessions] = await Promise.all([
    listOwnDocuments(),
    listOwnDiscussionSessions(),
  ]);

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-4xl px-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-accent">심화 학습</p>
            <h1 className="mt-1 font-[family-name:var(--font-display-kr)] text-3xl font-bold">
              논문·자료 토론
            </h1>
          </div>
          <Link href="/materials" className="text-sm font-semibold text-accent">
            논문·연구자료 먼저 올리기
          </Link>
        </div>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-ink-soft">
          자료가 없어도 정치·경제·AI 등 원하는 주제로 AI가 먼저 질문합니다.
          답변할 때마다 논리와 근거를 분석하고 반론이나 새로운 질문을 이어갑니다.
        </p>

        <div className="mt-8">
          <DiscussionStartForm
            initialDocumentId={initialDocumentId}
            documents={documents.map((document) => ({
              id: document.id,
              title: document.title,
              organization: document.organization,
            }))}
          />
        </div>

        <section className="mt-12">
          <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
            이전 토론
          </h2>
          {sessions.length === 0 ? (
            <p className="mt-4 border border-line bg-card p-5 text-sm text-ink-soft">
              아직 토론 기록이 없습니다.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line border border-line bg-card">
              {sessions.map((session) => (
                <li key={session.id}>
                  <Link
                    href={`/discussion/${session.id}`}
                    className="block p-5 hover:bg-wash"
                  >
                    <p className="text-xs text-ink-soft">
                      {session.category} ·{' '}
                      {session.status === 'active' ? '진행 중' : '종료'}
                    </p>
                    <p className="mt-1 font-semibold">{session.topic}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
