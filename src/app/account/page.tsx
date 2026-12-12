import Link from 'next/link';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { UsageMeter } from '@/components/UsageMeter';
import { SAMPLE_CANDIDATE } from '@/data/sampleCandidate';
import { getOwnProfile, getSessionUser } from '@/lib/supabase/server';
import { getUsageSnapshot } from '@/lib/usage';

import { AccountNameForm } from './AccountNameForm';
import { CandidateBriefForm } from './CandidateBriefForm';

export const instant = false;

export default async function AccountPage() {
  const user = await getSessionUser();
  const profile = await getOwnProfile();
  const usage = await getUsageSnapshot(user?.id ?? 'dev-anonymous');

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>

      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <h1 className="font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          내 정보
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          프로필은 본인만 읽고 수정할 수 있습니다. (RLS) 실명·주민번호는 받지 않습니다.
        </p>

        <div className="mt-6">
          <UsageMeter usage={usage} />
        </div>

        <section className="mt-8 border border-line bg-card p-6">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-ink-soft">이메일</dt>
              <dd className="mt-1 font-medium">{profile?.email ?? user?.email ?? '-'}</dd>
            </div>
          </dl>

          <div className="mt-6">
            <AccountNameForm initialName={profile?.display_name ?? ''} />
          </div>
        </section>

        <section className="mt-8 border border-line bg-card p-6">
          <h2 className="font-[family-name:var(--font-display-kr)] text-xl font-semibold">
            연습용 지원 요약
          </h2>
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            비우면 기본 가상 지원자({SAMPLE_CANDIDATE.displayName}) 맥락을 씁니다.
          </p>
          <div className="mt-5">
            <CandidateBriefForm
              targetOrg={profile?.target_org ?? SAMPLE_CANDIDATE.targetOrg}
              targetRole={profile?.target_role ?? SAMPLE_CANDIDATE.targetRole}
              experienceSummary={
                profile?.experience_summary ?? SAMPLE_CANDIDATE.experienceSummary
              }
              motivation={profile?.motivation ?? SAMPLE_CANDIDATE.motivation}
            />
          </div>
        </section>

        <p className="mt-6 text-sm">
          <Link href="/practice" className="font-semibold text-accent">
            연습으로 돌아가기
          </Link>
        </p>
      </main>
    </div>
  );
}
