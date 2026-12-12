'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';

import { UsageMeter } from '@/components/UsageMeter';
import type { DebateFeedback } from '@/lib/llm';
import type { UsageSnapshot } from '@/lib/usage';

import { submitDebateArgument } from './actions';

export function DebateForm({
  documentId,
  initialUsage,
}: {
  documentId: string;
  initialUsage: UsageSnapshot;
}) {
  const [feedback, setFeedback] = useState<DebateFeedback | null>(null);
  const [usage, setUsage] = useState(initialUsage);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError('');
    startTransition(async () => {
      const result = await submitDebateArgument(formData);
      if (result.usage) setUsage(result.usage);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setFeedback(result.feedback);
    });
  }

  return (
    <div className="space-y-6">
      <UsageMeter usage={usage} />
      <form action={submit} className="space-y-5 border border-line bg-card p-6">
        <input type="hidden" name="documentId" value={documentId} />
        <fieldset>
          <legend className="text-sm font-semibold">내 입장</legend>
          <div className="mt-2 flex gap-5 text-sm">
            <label><input type="radio" name="stance" value="pro" defaultChecked /> 찬성</label>
            <label><input type="radio" name="stance" value="con" /> 반대</label>
          </div>
        </fieldset>
        <div>
          <label htmlFor="argument" className="text-sm font-semibold">
            주장과 근거
          </label>
          <textarea
            id="argument"
            name="argument"
            rows={8}
            maxLength={2500}
            required
            className="mt-2 w-full border border-line bg-paper px-3 py-3 text-sm leading-6"
            placeholder="결론 → 자료의 근거 → 예상 반론에 대한 답 순서로 적어 보세요."
          />
        </div>
        <button
          disabled={pending || !usage.allowed}
          className="bg-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? '반론 준비 중…' : '토론 피드백 받기'}
        </button>
      </form>

      {error ? <p className="border border-line bg-card p-4 text-sm">{error}</p> : null}

      {feedback ? (
        <section className="space-y-4 border border-line bg-card p-6">
          <h2 className="font-[family-name:var(--font-display-kr)] text-xl font-semibold">
            {feedback.summary}
          </h2>
          <div>
            <h3 className="text-sm font-semibold">잘한 점</h3>
            <ul className="mt-2 text-sm leading-6 text-ink-soft">
              {feedback.strengths.map((item) => <li key={item}>· {item}</li>)}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">보완할 점</h3>
            <ul className="mt-2 text-sm leading-6 text-ink-soft">
              {feedback.improvements.map((item) => <li key={item}>· {item}</li>)}
            </ul>
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold">상대편의 반론</h3>
            <p className="mt-2 text-sm leading-6">{feedback.counterArgument}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href={`/practice?document=${documentId}`}
              className="bg-accent px-5 py-3 text-sm font-semibold text-white"
            >
              다음: 면접형 질문
            </Link>
            <Link
              href={`/reports/${documentId}`}
              className="border border-line px-5 py-3 text-sm font-semibold"
            >
              현재 리포트 보기
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
