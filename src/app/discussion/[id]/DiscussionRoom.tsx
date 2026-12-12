'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';

import { UsageMeter } from '@/components/UsageMeter';
import type { DiscussionTurnRow } from '@/types/database';
import type { UsageSnapshot } from '@/lib/usage';

import { replyDiscussion } from '../actions';

export function DiscussionRoom({
  sessionId,
  initialTurns,
  initialUsage,
  initialCompleted,
  maxUserTurns,
}: {
  sessionId: string;
  initialTurns: DiscussionTurnRow[];
  initialUsage: UsageSnapshot;
  initialCompleted: boolean;
  maxUserTurns: number;
}) {
  const [turns, setTurns] = useState(initialTurns);
  const [usage, setUsage] = useState(initialUsage);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [completed, setCompleted] = useState(initialCompleted);
  const [pending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement>(null);
  const userTurnCount = turns.filter((turn) => turn.role === 'user').length;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, pending]);

  function submit(formData: FormData) {
    const sentAnswer = answer.trim();
    if (!sentAnswer) return;
    setError('');
    startTransition(async () => {
      const result = await replyDiscussion(formData);
      if (result.usage) setUsage(result.usage);
      if (!result.ok) {
        setError(result.error);
        return;
      }

      const sequence =
        Math.max(0, ...turns.map((turn) => turn.sequence)) + 1;
      const now = new Date().toISOString();
      setTurns((current) => [
        ...current,
        {
          id: `local-user-${sequence}`,
          session_id: sessionId,
          user_id: 'current',
          sequence,
          role: 'user',
          content: result.userContent,
          analysis_summary: null,
          strengths: [],
          improvements: [],
          question_type: null,
          created_at: now,
        },
        {
          id: `local-assistant-${sequence + 1}`,
          session_id: sessionId,
          user_id: 'current',
          sequence: sequence + 1,
          role: 'assistant',
          content: `${result.reply.response}\n\n${result.reply.nextQuestion}`,
          analysis_summary: result.reply.analysisSummary,
          strengths: result.reply.strengths,
          improvements: result.reply.improvements,
          question_type: result.reply.questionType,
          created_at: now,
        },
      ]);
      setAnswer('');
      setCompleted(result.completed);
    });
  }

  return (
    <div className="space-y-5">
      <UsageMeter usage={usage} />
      <p className="text-sm text-ink-soft">
        답변 {userTurnCount}/{maxUserTurns} ·{' '}
        {completed ? '토론 종료' : '진행 중'}
      </p>

      <div className="space-y-4">
        {turns.map((turn) => (
          <article
            key={turn.id}
            className={
              turn.role === 'user'
                ? 'ml-auto max-w-[88%] border border-accent bg-accent p-5 text-white'
                : 'mr-auto max-w-[92%] border border-line bg-card p-5'
            }
          >
            <p className="text-xs font-semibold opacity-70">
              {turn.role === 'user'
                ? '나'
                : `토론 진행자${turn.question_type ? ` · ${turn.question_type}` : ''}`}
            </p>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7">
              {turn.content}
            </p>
            {turn.analysis_summary ? (
              <details className="mt-4 border-t border-line pt-3">
                <summary className="cursor-pointer text-sm font-semibold">
                  내 답변 분석 보기
                </summary>
                <p className="mt-3 text-sm leading-6 text-ink-soft">
                  {turn.analysis_summary}
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold">강점</p>
                    <ul className="mt-1 text-sm leading-6 text-ink-soft">
                      {turn.strengths.map((item) => <li key={item}>· {item}</li>)}
                    </ul>
                  </div>
                  <div>
                    <p className="text-xs font-semibold">개선점</p>
                    <ul className="mt-1 text-sm leading-6 text-ink-soft">
                      {turn.improvements.map((item) => <li key={item}>· {item}</li>)}
                    </ul>
                  </div>
                </div>
              </details>
            ) : null}
          </article>
        ))}
        {pending ? (
          <div className="mr-auto border border-line bg-card p-4 text-sm text-ink-soft">
            답변의 근거와 논리를 분석하고 있습니다…
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      {!completed ? (
        <form action={submit} className="sticky bottom-4 space-y-3 border border-line bg-card p-4 shadow-lg">
          <input type="hidden" name="sessionId" value={sessionId} />
          <textarea
            name="answer"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            rows={5}
            maxLength={3000}
            disabled={pending || !usage.allowed}
            className="w-full border border-line bg-paper px-3 py-3 text-sm leading-6"
            placeholder="주장과 근거를 답해 보세요."
          />
          <button
            disabled={pending || !usage.allowed || !answer.trim()}
            className="bg-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {pending ? '분석 중…' : '답변 보내기'}
          </button>
        </form>
      ) : (
        <div className="border border-line bg-wash p-5">
          <p className="text-sm">설정된 최대 턴까지 토론을 마쳤습니다.</p>
          <Link href="/discussion" className="mt-3 inline-block text-sm font-semibold text-accent">
            새 토론 시작
          </Link>
        </div>
      )}

      {error ? <p className="border border-line bg-card p-4 text-sm">{error}</p> : null}
    </div>
  );
}
