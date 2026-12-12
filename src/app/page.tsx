import Link from 'next/link';
import { Suspense } from 'react';

import { HeaderFallback } from '@/components/HeaderFallback';
import { SiteHeader } from '@/components/SiteHeader';
import { usageLimits } from '@/config/limits';
import { SAFETY_RULES } from '@/config/safety';
import { NCS_COMPETENCIES } from '@/data/ncsCompetencies';
import { SAMPLE_CANDIDATE } from '@/data/sampleCandidate';

export default function HomePage() {
  return (
    <div className="min-h-full bg-paper text-ink">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[70vh] bg-[radial-gradient(ellipse_at_top,_#dfe9ee_0%,_transparent_58%)]" />

      <Suspense fallback={<HeaderFallback />}>
        <SiteHeader />
      </Suspense>

      <main className="relative mx-auto w-full max-w-5xl px-6 pb-20 pt-10">
        <section className="max-w-3xl">
          <p className="font-[family-name:var(--font-display-kr)] text-5xl font-bold leading-tight tracking-tight text-ink sm:text-6xl">
            공면연습
          </p>
          <h1 className="mt-5 max-w-2xl text-xl leading-8 text-ink-soft sm:text-2xl sm:leading-9">
            비싼 면접학원 없이, 실제 면접장처럼 무료로 훈련하세요.
          </h1>
          <p className="mt-4 max-w-xl text-base leading-7 text-ink-soft">
            면접관이 질문을 읽고 타이머가 흐릅니다. 말로 답하면 꼬리질문이 이어지고, 끝나면
            공개 채점 기준표에 따른 항목별 점수·근거·추천 답변을 리포트로 받습니다.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/interview"
              className="inline-flex items-center bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-deep"
            >
              실전 모의면접 시작
            </Link>
            <Link
              href="/materials"
              className="inline-flex items-center border border-line bg-card px-5 py-3 text-sm font-semibold text-ink transition hover:bg-wash"
            >
              자소서·공고 먼저 올리기
            </Link>
            <Link
              href="/discussion"
              className="inline-flex items-center border border-line bg-card px-5 py-3 text-sm font-semibold text-ink transition hover:bg-wash"
            >
              심화 학습 / 논문·자료 토론
            </Link>
          </div>
        </section>

        <section id="how" className="mt-20 grid gap-4 sm:grid-cols-3">
          {[
            {
              title: '1. 실전처럼',
              body: '기관·직무·면접 유형·면접관(실무/임원/압박)을 고르면 질문을 소리로 읽고 준비·답변 타이머가 흐릅니다.',
            },
            {
              title: '2. 객관적 채점',
              body: '공개된 5개 항목 기준표로 100점 채점, 답변 원문을 인용한 근거와 말 속도·군말 같은 객관 지표를 함께 보여 줍니다.',
            },
            {
              title: '3. 모범 답변 듣기',
              body: '내가 말한 사실만으로 다시 쓴 추천 답변을 소리로 듣고, 같은 질문에 다시 답해 점수 변화를 확인합니다.',
            },
          ].map((item) => (
            <article key={item.title} className="border border-line bg-card p-5">
              <h2 className="font-[family-name:var(--font-display-kr)] text-xl font-semibold text-ink">
                {item.title}
              </h2>
              <p className="mt-2 text-sm leading-6 text-ink-soft">{item.body}</p>
            </article>
          ))}
        </section>

        <section className="mt-16 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="border border-line bg-card p-6">
            <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
              연습에 쓰는 NCS 역량
            </h2>
            <ul className="mt-5 space-y-4">
              {NCS_COMPETENCIES.slice(0, 4).map((item) => (
                <li key={item.id} className="border-t border-line pt-4 first:border-t-0 first:pt-0">
                  <p className="font-semibold text-ink">{item.name}</p>
                  <p className="mt-1 text-sm leading-6 text-ink-soft">{item.summary}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-line bg-wash p-6">
            <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
              개발용 가상 지원자
            </h2>
            <p className="mt-2 text-sm text-ink-soft">실제 이력서가 아닙니다.</p>
            <dl className="mt-5 space-y-3 text-sm leading-6">
              <div>
                <dt className="text-ink-soft">이름</dt>
                <dd className="font-medium">{SAMPLE_CANDIDATE.displayName}</dd>
              </div>
              <div>
                <dt className="text-ink-soft">지원</dt>
                <dd className="font-medium">
                  {SAMPLE_CANDIDATE.targetOrg} · {SAMPLE_CANDIDATE.targetRole}
                </dd>
              </div>
              <div>
                <dt className="text-ink-soft">초점 역량</dt>
                <dd className="font-medium">{SAMPLE_CANDIDATE.ncsFocus.join(', ')}</dd>
              </div>
            </dl>
            <p className="mt-6 text-xs leading-5 text-ink-soft">
              일 {usageLimits.daily}회 · 월 {usageLimits.monthly}회 한도는 설정값으로 조정합니다.
            </p>
          </div>
        </section>

        <section className="mt-16 border border-line bg-card p-6">
          <h2 className="font-[family-name:var(--font-display-kr)] text-2xl font-semibold">
            하지 않는 일
          </h2>
          <ul className="mt-4 space-y-2 text-sm leading-6 text-ink-soft">
            {SAFETY_RULES.map((rule) => (
              <li key={rule}>· {rule}</li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="relative border-t border-line">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-8 text-sm text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p>공면연습 · 연습용 피드백만 제공합니다.</p>
          <p>LLM 키는 서버에서만 사용합니다.</p>
        </div>
      </footer>
    </div>
  );
}
