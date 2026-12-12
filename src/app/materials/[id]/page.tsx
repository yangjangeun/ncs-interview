import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import {
  getOwnDocument,
  listOwnRelatedDocuments,
} from '@/lib/documents';

export const instant = false;

export default async function MaterialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const document = await getOwnDocument(id);
  if (!document) notFound();
  const relatedDocuments = await listOwnRelatedDocuments(document);

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-3xl px-6 pb-16">
        <Link href="/materials" className="text-sm font-semibold text-accent">
          ← 자료실
        </Link>
        <h1 className="mt-4 font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          {document.title}
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          {[document.organization, document.target_role].filter(Boolean).join(' · ') ||
            '기관·직무 미입력'}
        </p>
        {relatedDocuments.length > 1 ? (
          <p className="mt-2 text-sm text-accent">
            같은 기관 자료 {relatedDocuments.length}건을 면접 피드백 문맥에 함께 반영합니다.
          </p>
        ) : null}

        <section className="mt-8 border border-line bg-card p-6">
          <h2 className="text-sm font-semibold">자료 요약</h2>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink-soft">
            {document.summary ?? 'LLM 분석이 완료되지 않았습니다. 원문은 저장되어 있습니다.'}
          </p>
        </section>

        {document.interview_question ? (
          <section className="mt-6 border border-line bg-card p-6">
            <h2 className="text-sm font-semibold">자료 기반 첫 면접 질문</h2>
            <p className="mt-2 text-base leading-7">{document.interview_question}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link
                href={`/interview?document=${document.id}`}
                className="inline-flex bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-deep"
              >
                이 자료로 실전 모의면접
              </Link>
              <Link
                href={`/practice?document=${document.id}`}
                className="inline-flex border border-line px-5 py-3 text-sm font-semibold hover:bg-wash"
              >
                이 질문만 연습
              </Link>
            </div>
          </section>
        ) : null}

        {document.debate_topic ? (
          <section className="mt-6 border border-line bg-card p-6">
            <h2 className="text-sm font-semibold">토론 주제</h2>
            <p className="mt-2 text-base leading-7">{document.debate_topic}</p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <h3 className="text-sm font-semibold">찬성 논거</h3>
                <ul className="mt-2 space-y-1 text-sm leading-6 text-ink-soft">
                  {document.pro_arguments.map((item) => <li key={item}>· {item}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-semibold">반대 논거</h3>
                <ul className="mt-2 space-y-1 text-sm leading-6 text-ink-soft">
                  {document.con_arguments.map((item) => <li key={item}>· {item}</li>)}
                </ul>
              </div>
            </div>
            <p className="mt-4 text-xs text-ink-soft">
              양쪽 논거는 반박 연습용이며 정치적 지지 판단이 아닙니다.
            </p>
            <Link
              href={`/debate?document=${document.id}`}
              className="mt-5 inline-flex bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-deep"
            >
              이 주제로 토론 연습
            </Link>
          </section>
        ) : null}

        <details className="mt-6 border border-line bg-card p-6">
          <summary className="cursor-pointer text-sm font-semibold">추출된 원문 보기</summary>
          <p className="mt-4 max-h-96 overflow-auto whitespace-pre-wrap text-sm leading-6 text-ink-soft">
            {document.extracted_text}
          </p>
        </details>

        <p className="mt-6">
          <Link
            href={`/discussion?document=${document.id}`}
            className="mr-5 text-sm font-semibold text-accent"
          >
            이 자료로 실시간 토론
          </Link>
          <Link
            href={`/reports/${document.id}`}
            className="text-sm font-semibold text-accent"
          >
            이 자료의 통합 리포트 보기
          </Link>
        </p>
      </main>
    </div>
  );
}
