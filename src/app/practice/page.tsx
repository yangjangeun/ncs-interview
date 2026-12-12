import Link from 'next/link';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { NCS_COMPETENCIES } from '@/data/ncsCompetencies';
import { SAMPLE_CANDIDATE } from '@/data/sampleCandidate';
import { usageLimits } from '@/config/limits';
import { getOwnDocument } from '@/lib/documents';
import { getOwnProfile, getSessionUser } from '@/lib/supabase/server';
import { getUsageSnapshot } from '@/lib/usage';

import { PracticeForm } from './PracticeForm';

export const instant = false;

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ document?: string }>;
}) {
  const { document: documentId } = await searchParams;
  const profile = await getOwnProfile();
  const user = await getSessionUser();
  const usage = await getUsageSnapshot(user?.id ?? 'dev-anonymous');
  const document = documentId ? await getOwnDocument(documentId) : null;

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>

      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-display-kr)] text-3xl font-bold tracking-tight">
              {document ? '내 자료로 공공기관 실전면접' : '공공기관 실전면접 연습'}
            </h1>
            <p className="mt-3 text-sm leading-6 text-ink-soft">
              {document
                ? [document.organization, document.target_role]
                    .filter(Boolean)
                    .join(' · ') || document.title
                : profile?.display_name
                  ? `${profile.display_name}님 · ${
                      profile.target_org && profile.target_role
                        ? `${profile.target_org} · ${profile.target_role}`
                        : `${SAMPLE_CANDIDATE.displayName}(기본 가상) · ${SAMPLE_CANDIDATE.targetOrg} · ${SAMPLE_CANDIDATE.targetRole}`
                    }`
                  : profile?.target_org && profile?.target_role
                ? `${profile.target_org} · ${profile.target_role}`
                : `${SAMPLE_CANDIDATE.displayName}(기본 가상) · ${SAMPLE_CANDIDATE.targetOrg} · ${SAMPLE_CANDIDATE.targetRole}`}
            </p>
          </div>
          <Link href="/history" className="text-sm font-semibold text-accent">
            내 연습 기록
          </Link>
        </div>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          {document
            ? `「${document.title}」의 내용과 기관·직무를 기준으로 질문하고 피드백합니다.`
            : '기본 가상 데이터입니다. 내 자료를 쓰려면 자료실에서 먼저 등록하세요.'}
        </p>

        <div className="mt-8">
          <PracticeForm
            competencies={NCS_COMPETENCIES}
            initialUsage={usage}
            maxTurns={usageLimits.sessionMaxTurns}
            initialQuestion={document?.interview_question ?? undefined}
            documentId={document?.id}
          />
        </div>
      </main>
    </div>
  );
}
