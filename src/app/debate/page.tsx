import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { getOwnDocument } from '@/lib/documents';
import { getSessionUser } from '@/lib/supabase/server';
import { getUsageSnapshot } from '@/lib/usage';

import { DebateForm } from './DebateForm';

export const instant = false;

export default async function DebatePage({
  searchParams,
}: {
  searchParams: Promise<{ document?: string }>;
}) {
  const { document: id } = await searchParams;
  const document = id ? await getOwnDocument(id) : null;
  if (!document?.debate_topic) notFound();

  const user = await getSessionUser();
  const usage = await getUsageSnapshot(user?.id ?? '');

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <p className="text-sm text-ink-soft">{document.title}</p>
        <h1 className="mt-2 font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          주제 토론 연습
        </h1>
        <section className="mt-6 border border-line bg-wash p-5">
          <p className="text-xs font-semibold text-ink-soft">토론 주제</p>
          <p className="mt-2 text-lg leading-8">{document.debate_topic}</p>
        </section>
        <div className="mt-6">
          <DebateForm documentId={document.id} initialUsage={usage} />
        </div>
      </main>
    </div>
  );
}
