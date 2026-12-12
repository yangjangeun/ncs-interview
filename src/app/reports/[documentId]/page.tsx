import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { getMaterialReport } from '@/lib/documents';

export const instant = false;

export default async function ReportPage({
  params,
}: {
  params: Promise<{ documentId: string }>;
}) {
  const { documentId } = await params;
  const report = await getMaterialReport(documentId);
  if (!report) notFound();

  const strengths = [
    ...report.debates.flatMap((item) => item.strengths),
    ...report.interviews.flatMap((item) => item.feedback_strengths),
  ];
  const improvements = [
    ...report.debates.flatMap((item) => item.improvements),
    ...report.interviews.flatMap((item) => item.feedback_improvements),
  ];
  const scored = report.interviews.filter((item) => item.score_details);
  const averageScore = scored.length
    ? Math.round(
        scored.reduce((sum, item) => sum + (item.score_total ?? 0), 0) /
          scored.length,
      )
    : null;
  const blindRisks = report.interviews.flatMap((item) => item.blind_risks);

  return (
    <div className="min-h-full bg-paper text-ink">
      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>
      <main className="mx-auto w-full max-w-4xl px-6 pb-16">
        <p className="text-sm text-ink-soft">{report.document.title}</p>
        <h1 className="mt-2 font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          연습 피드백 리포트
        </h1>
        <p className="mt-2 text-sm text-ink-soft">
          합격 예측이 아닌, 저장된 토론·면접 피드백의 연습 기록입니다.
        </p>

        <section className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            ['자료', '1건'],
            ['토론', `${report.debates.length}회`],
            ['면접 답변', `${report.interviews.length}회`],
          ].map(([label, value]) => (
            <div key={label} className="border border-line bg-card p-5">
              <p className="text-sm text-ink-soft">{label}</p>
              <p className="mt-1 text-2xl font-semibold">{value}</p>
            </div>
          ))}
        </section>

        {averageScore !== null ? (
          <section className="mt-6 border border-line bg-wash p-6">
            <h2 className="font-[family-name:var(--font-display-kr)] text-xl font-semibold">
              공공기관 면접 답변 평균
            </h2>
            <p className="mt-2 text-4xl font-bold text-accent">
              {averageScore}
              <span className="text-base font-normal text-ink-soft">/100</span>
            </p>
            <p className="mt-2 text-sm text-ink-soft">
              구조·근거·직무연관·공공성·명확성의 연습용 점수이며 합격 예측이 아닙니다.
            </p>
            <h3 className="mt-5 text-sm font-semibold">블라인드 점검 누적</h3>
            {blindRisks.length ? (
              <ul className="mt-2 text-sm leading-6 text-ink-soft">
                {blindRisks.map((item, index) => (
                  <li key={`${index}-${item}`}>· {item}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">확인된 위험 표현이 없습니다.</p>
            )}
          </section>
        ) : null}

        <section className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="border border-line bg-card p-6">
            <h2 className="font-[family-name:var(--font-display-kr)] text-xl font-semibold">
              확인된 강점
            </h2>
            {strengths.length ? (
              <ul className="mt-3 space-y-2 text-sm leading-6 text-ink-soft">
                {strengths.map((item, index) => <li key={`${index}-${item}`}>· {item}</li>)}
              </ul>
            ) : <p className="mt-3 text-sm text-ink-soft">아직 피드백이 없습니다.</p>}
          </div>
          <div className="border border-line bg-card p-6">
            <h2 className="font-[family-name:var(--font-display-kr)] text-xl font-semibold">
              다음 연습 과제
            </h2>
            {improvements.length ? (
              <ul className="mt-3 space-y-2 text-sm leading-6 text-ink-soft">
                {improvements.map((item, index) => <li key={`${index}-${item}`}>· {item}</li>)}
              </ul>
            ) : <p className="mt-3 text-sm text-ink-soft">아직 피드백이 없습니다.</p>}
          </div>
        </section>

        <section className="mt-6 border border-line bg-card p-6">
          <h2 className="font-[family-name:var(--font-display-kr)] text-xl font-semibold">
            진행 순서
          </h2>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href={`/materials/${documentId}`} className="border border-line px-4 py-2 text-sm font-semibold">
              1. 자료 확인
            </Link>
            {report.document.debate_topic ? (
              <Link href={`/debate?document=${documentId}`} className="border border-line px-4 py-2 text-sm font-semibold">
                2. 토론 연습
              </Link>
            ) : null}
            <Link href={`/practice?document=${documentId}`} className="bg-accent px-4 py-2 text-sm font-semibold text-white">
              3. 면접 연습
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
