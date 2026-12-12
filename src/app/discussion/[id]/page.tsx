import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { getOwnDiscussion } from '@/lib/discussions';
import { getOwnDocument } from '@/lib/documents';
import { getSessionUser } from '@/lib/supabase/server';
import { getUsageSnapshot } from '@/lib/usage';

import { DiscussionRoom } from './DiscussionRoom';

export const instant = false;

export default async function DiscussionRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const discussion = await getOwnDiscussion(id);
  if (!discussion) notFound();

  const user = await getSessionUser();
  const usage = await getUsageSnapshot(user?.id ?? '');
  const document = discussion.session.source_document_id
    ? await getOwnDocument(discussion.session.source_document_id)
    : null;

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl px-6 pb-20">
        <Link href="/discussion" className="text-sm font-semibold text-accent">
          ← 토론 목록
        </Link>
        <p className="mt-5 text-sm text-ink-soft">
          {discussion.session.category}
          {document ? ` · 자료: ${document.title}` : ''}
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display-kr)] text-2xl font-bold leading-9">
          {discussion.session.topic}
        </h1>
        <p className="mt-2 text-xs leading-5 text-ink-soft">
          정책과 쟁점을 토론하되 정당 지지나 사용자 정치 성향은 판단하지 않습니다.
        </p>

        <div className="mt-8">
          <DiscussionRoom
            sessionId={discussion.session.id}
            initialTurns={discussion.turns}
            initialUsage={usage}
            initialCompleted={discussion.session.status === 'completed'}
            maxUserTurns={discussion.session.max_user_turns}
          />
        </div>
      </main>
    </div>
  );
}
