'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';

import { UsageMeter } from '@/components/UsageMeter';
import {
  pickRandomQuestion,
  primaryQuestion,
  type NcsCompetency,
} from '@/data/ncsCompetencies';
import type { InterviewFeedback } from '@/lib/llm';
import type { UsageSnapshot } from '@/lib/usage';

import { submitPracticeAnswer } from './actions';

type PracticeFormProps = {
  competencies: NcsCompetency[];
  initialUsage: UsageSnapshot;
  maxTurns: number;
  initialQuestion?: string;
  documentId?: string;
};

export function PracticeForm({
  competencies,
  initialUsage,
  maxTurns,
  initialQuestion,
  documentId,
}: PracticeFormProps) {
  const [competencyId, setCompetencyId] = useState(competencies[0]?.id ?? '');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState<InterviewFeedback | null>(null);
  const [model, setModel] = useState('');
  const [turnId, setTurnId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [turnIndex, setTurnIndex] = useState(0);
  // SSR과 맞추기 위해 첫 렌더는 고정 질문, 마운트 후 랜덤
  const [question, setQuestion] = useState(() =>
    initialQuestion || (competencies[0] ? primaryQuestion(competencies[0]) : ''),
  );
  const [canContinue, setCanContinue] = useState(false);
  const [usage, setUsage] = useState(initialUsage);
  const [pending, startTransition] = useTransition();

  const current = competencies.find((item) => item.id === competencyId) ?? competencies[0];
  const blocked = !usage.allowed;
  const inSession = Boolean(sessionId);

  useEffect(() => {
    if (!initialQuestion && competencies[0]) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuestion(pickRandomQuestion(competencies[0]));
    }
    // 첫 진입 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function resetSession() {
    setSessionId(null);
    setTurnIndex(0);
    setFeedback(null);
    setTurnId(null);
    setCanContinue(false);
    setAnswer('');
    setError('');
    setQuestion(
      initialQuestion || (current ? pickRandomQuestion(current) : ''),
    );
  }

  function onSubmit(formData: FormData) {
    setError('');
    setFeedback(null);
    setTurnId(null);
    startTransition(async () => {
      const result = await submitPracticeAnswer(formData);
      if (result.usage) {
        setUsage(result.usage);
      }
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setFeedback(result.feedback);
      setModel(result.model);
      setTurnId(result.turnId);
      setSessionId(result.sessionId);
      setTurnIndex(result.turnIndex);
      setCanContinue(result.canContinue);
      if (result.canContinue && result.nextQuestion) {
        // 이어하기 준비: 질문은 유지해 두고, 사용자가 버튼을 누르면 입력란만 비움
      }
    });
  }

  function continueNext() {
    if (!feedback?.followUpQuestion) {
      return;
    }
    setQuestion(feedback.followUpQuestion);
    setAnswer('');
    setFeedback(null);
    setTurnId(null);
    setCanContinue(false);
    setError('');
  }

  return (
    <div className="space-y-6">
      <UsageMeter usage={usage} />

      <form action={onSubmit} className="space-y-5 border border-line bg-card p-6">
        <input type="hidden" name="sessionId" value={sessionId ?? ''} />
        <input type="hidden" name="question" value={question} />
        <input type="hidden" name="documentId" value={documentId ?? ''} />

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
          <p>
            세션 턴 {turnIndex > 0 ? turnIndex : 1}/{maxTurns}
            {inSession ? ' · 진행 중' : ''}
          </p>
          {inSession ? (
            <button
              type="button"
              onClick={resetSession}
              className="font-semibold text-accent"
            >
              새 세션 시작
            </button>
          ) : null}
        </div>

        <div>
          <label htmlFor="competencyId" className="text-sm font-semibold text-ink">
            NCS 역량
          </label>
          <select
            id="competencyId"
            name="competencyId"
            value={competencyId}
            disabled={inSession}
            onChange={(event) => {
              const next = event.target.value;
              setCompetencyId(next);
              const found = competencies.find((item) => item.id === next);
              setQuestion(found ? pickRandomQuestion(found) : '');
              setFeedback(null);
              setError('');
            }}
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm text-ink outline-none focus:border-accent disabled:opacity-60"
          >
            {competencies.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div className="border border-line bg-wash p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">
            {turnIndex > 1 ? `이어질 질문 (${turnIndex}턴)` : '질문'}
          </p>
          <p className="mt-2 text-base leading-7 text-ink">{question}</p>
        </div>

        <div>
          <label htmlFor="answer" className="text-sm font-semibold text-ink">
            내 답변
          </label>
          <textarea
            id="answer"
            name="answer"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            rows={7}
            disabled={blocked || Boolean(feedback && canContinue)}
            placeholder="면접장에서 말하듯, 2~3분 분량으로 적어 보세요."
            className="mt-2 w-full resize-y border border-line bg-paper px-3 py-3 text-sm leading-6 text-ink outline-none focus:border-accent disabled:opacity-60"
          />
        </div>

        {!feedback ? (
          <button
            type="submit"
            disabled={pending || blocked}
            className="bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-deep disabled:opacity-60"
          >
            {pending ? '피드백 준비 중…' : '연습 피드백 받기'}
          </button>
        ) : null}
      </form>

      {error ? (
        <p className="border border-line bg-card px-4 py-3 text-sm text-ink-soft">{error}</p>
      ) : null}

      {feedback ? (
        <section className="space-y-4 border border-line bg-card p-6">
          <div>
            <p className="text-xs font-semibold text-ink-soft">
              연습용 피드백 · {turnIndex}/{maxTurns}턴
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display-kr)] text-xl font-semibold text-ink">
              {feedback.summary}
            </h2>
            {model ? <p className="mt-1 text-xs text-ink-soft">모델: {model}</p> : null}
          </div>
          <div className="border border-line bg-wash p-4">
            <div className="flex items-end justify-between">
              <h3 className="text-sm font-semibold">답변 구조 채점</h3>
              <p className="text-2xl font-bold text-accent">
                {feedback.score.total}
                <span className="text-sm font-normal text-ink-soft">/100</span>
              </p>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
              {[
                ['구조', feedback.score.structure],
                ['근거', feedback.score.evidence],
                ['직무연관', feedback.score.jobRelevance],
                ['공공성', feedback.score.publicService],
                ['명확성', feedback.score.clarity],
              ].map(([label, score]) => (
                <div key={String(label)}>
                  <dt className="text-xs text-ink-soft">{label}</dt>
                  <dd className="font-semibold">{score}/20</dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">잘한 점</h3>
            <ul className="mt-2 space-y-1 text-sm leading-6 text-ink-soft">
              {feedback.strengths.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-ink">고칠 점</h3>
            <ul className="mt-2 space-y-1 text-sm leading-6 text-ink-soft">
              {feedback.improvements.map((item) => (
                <li key={item}>· {item}</li>
              ))}
            </ul>
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-ink">블라인드 점검</h3>
            {feedback.blindRisks.length ? (
              <ul className="mt-2 space-y-1 text-sm leading-6 text-ink-soft">
                {feedback.blindRisks.map((item) => <li key={item}>· {item}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-ink-soft">확인된 위험 표현이 없습니다.</p>
            )}
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-ink">수정 답변 제안</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-ink-soft">
              {feedback.revisedAnswer}
            </p>
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-ink">이어질 질문</h3>
            <p className="mt-2 text-sm leading-6 text-ink">{feedback.followUpQuestion}</p>
          </div>

          <div className="flex flex-wrap gap-3">
            {canContinue ? (
              <button
                type="button"
                onClick={continueNext}
                className="bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-deep"
              >
                이어서 답하기
              </button>
            ) : (
              <button
                type="button"
                onClick={resetSession}
                className="border border-line bg-card px-5 py-3 text-sm font-semibold text-ink hover:bg-wash"
              >
                새 세션 시작
              </button>
            )}
            {sessionId ? (
              <Link
                href={`/history/session/${sessionId}`}
                className="inline-flex items-center px-2 text-sm font-semibold text-accent"
              >
                세션 전체 보기
              </Link>
            ) : null}
            {turnId ? (
              <Link
                href={`/history/${turnId}`}
                className="inline-flex items-center px-2 text-sm font-semibold text-accent"
              >
                이 턴 기록
              </Link>
            ) : null}
            {documentId ? (
              <Link
                href={`/reports/${documentId}`}
                className="inline-flex items-center px-2 text-sm font-semibold text-accent"
              >
                통합 리포트
              </Link>
            ) : null}
          </div>
          <p className="text-xs text-ink-soft">합격을 보장하거나 단정하지 않는 연습용 의견입니다.</p>
        </section>
      ) : null}
    </div>
  );
}
