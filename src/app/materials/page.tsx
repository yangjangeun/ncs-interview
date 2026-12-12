import Link from 'next/link';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { usageLimits } from '@/config/limits';
import { listOwnDocuments } from '@/lib/documents';

import { MaterialUploadForm } from './MaterialUploadForm';

export const instant = false;

const KIND_LABEL: Record<string, string> = {
  resume: '이력서',
  cover_letter: '자기소개서',
  job_posting: '채용 공고',
  article: '기사',
  bill: '법안·정책',
  other: '기타',
};

export default async function MaterialsPage() {
  const documents = await listOwnDocuments();

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-4xl px-6 pb-16">
        <h1 className="font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          내 자료실
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          회원가입 없이 자소서·이력서·공고를 올리고 바로 실전 모의면접을 시작할 수 있습니다.
          게스트 자료는 이 브라우저에만 잠시 보관되며, 로그인하면 DB에 오래 남길 수 있습니다.
        </p>

        <div className="mt-8">
          <MaterialUploadForm maxMb={usageLimits.uploadMaxMb} />
        </div>

        <section className="mt-12">
          <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
            저장한 자료
          </h2>
          {documents.length === 0 ? (
            <p className="mt-4 border border-line bg-card p-5 text-sm text-ink-soft">
              아직 저장한 자료가 없습니다.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line border border-line bg-card">
              {documents.map((document) => (
                <li key={document.id}>
                  <Link
                    href={`/materials/${document.id}`}
                    className="block p-5 hover:bg-wash"
                  >
                    <p className="text-xs text-ink-soft">
                      {KIND_LABEL[document.kind] ?? document.kind}
                      {document.organization ? ` · ${document.organization}` : ''}
                    </p>
                    <p className="mt-1 font-semibold">{document.title}</p>
                    <p className="mt-1 line-clamp-2 text-sm leading-6 text-ink-soft">
                      {document.summary ?? '분석 없이 원문만 저장됨'}
                    </p>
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
