'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, useTransition } from 'react';

import { computeAnswerMetrics, detectBlindFlags } from '@/lib/interviewMetrics';
import type { InterviewStep } from '@/lib/mockInterviews';
import { useDictation, useSpeaker } from '@/lib/speech';
import type { InterviewAnswerRow, InterviewPlanItem } from '@/types/database';

import { submitInterviewAnswer } from '../actions';
import { AnswerFeedback } from '../AnswerFeedback';

type Phase = 'ready' | 'asking' | 'prep' | 'answering' | 'review' | 'evaluating' | 'feedback' | 'done';

type RetryTarget = {
  originalId: string;
  question: string;
  questionIndex: number;
  previous: InterviewAnswerRow;
};

const ACKNOWLEDGEMENTS = ['네, 잘 들었습니다.', '네, 알겠습니다.', '좋습니다. 다음 질문 드리겠습니다.'];
const FOLLOW_UP_PREP_SECONDS = 10;
const RETRY_PREP_SECONDS = 15;

function formatSeconds(total: number): string {
  const safe = Math.max(0, Math.ceil(total));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, '0')}`;
}

export function InterviewRoom({
  sessionId,
  organization,
  targetRole,
  interviewerLabel,
  interviewerTitle,
  mode,
  prepSeconds,
  answerSeconds,
  plan,
  plannedCount,
  initialStep,
  initialRetry,
}: {
  sessionId: string;
  organization: string;
  targetRole: string;
  interviewerLabel: string;
  interviewerTitle: string;
  mode: 'real' | 'practice';
  prepSeconds: number;
  answerSeconds: number;
  plan: InterviewPlanItem[];
  plannedCount: number;
  initialStep: InterviewStep | null;
  initialRetry: RetryTarget | null;
}) {
  const router = useRouter();
  const speaker = useSpeaker();
  const [finalText, setFinalText] = useState('');
  const [spoke, setSpoke] = useState(false);
  const appendFinal = useCallback((text: string) => {
    if (!text) return;
    setSpoke(true);
    setFinalText((previous) => (previous ? `${previous} ${text}` : text));
  }, []);
  const dictation = useDictation(appendFinal);

  const [phase, setPhase] = useState<Phase>(initialStep || initialRetry ? 'ready' : 'done');
  const [step, setStep] = useState<InterviewStep | null>(initialStep);
  const [retry, setRetry] = useState<RetryTarget | null>(initialRetry);
  const [upcoming, setUpcoming] = useState<InterviewStep | null>(initialStep);
  const [sessionDone, setSessionDone] = useState(initialStep === null);
  const [lastAnswer, setLastAnswer] = useState<InterviewAnswerRow | null>(null);
  const [compareTo, setCompareTo] = useState<InterviewAnswerRow | null>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [answerStartedAt, setAnswerStartedAt] = useState<number | null>(null);
  const [useVoice, setUseVoice] = useState(true);
  const [showQuestionText, setShowQuestionText] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const currentQuestion = retry ? retry.question : (step?.question ?? '');
  const currentIndex = retry ? retry.questionIndex : (step?.questionIndex ?? 0);
  const planItem = plan[currentIndex];
  const liveText = [finalText, dictation.interim].filter(Boolean).join(' ');
  const liveMetrics = computeAnswerMetrics(
    liveText,
    phase === 'answering' ? answerSeconds - remaining : null,
    spoke,
  );
  const liveBlindFlags = phase === 'answering' || phase === 'review' ? detectBlindFlags(liveText) : [];

  const beginAnswering = useCallback(() => {
    const now = Date.now();
    setPhase('answering');
    setAnswerStartedAt(now);
    setDeadline(now + answerSeconds * 1000);
    setRemaining(answerSeconds);
    if (useVoice && dictation.supported) dictation.start();
  }, [answerSeconds, dictation, useVoice]);

  const beginPrep = useCallback(
    (seconds: number) => {
      setPhase('prep');
      setDeadline(Date.now() + seconds * 1000);
      setRemaining(seconds);
    },
    [],
  );

  const ask = useCallback(
    (question: string, prepFor: number, prefix = '') => {
      setError(null);
      setFinalText('');
      setSpoke(false);
      setAnswerStartedAt(null);
      setDeadline(null);
      setPhase('asking');
      const spoken = prefix ? `${prefix} ${question}` : question;
      if (!speaker.supported) {
        beginPrep(prepFor);
        return;
      }
      speaker.speak(spoken, () => beginPrep(prepFor));
    },
    [beginPrep, speaker],
  );

  const prepFor = useCallback(
    (target: InterviewStep | null, isRetry: boolean) => {
      if (isRetry) return Math.min(prepSeconds, RETRY_PREP_SECONDS);
      if (target?.kind === 'follow_up') return Math.min(prepSeconds, FOLLOW_UP_PREP_SECONDS);
      return prepSeconds;
    },
    [prepSeconds],
  );

  const goToReport = useCallback(() => {
    router.push(`/interview/${sessionId}/report`);
  }, [router, sessionId]);

  const submit = useCallback(
    (fromTimeout: boolean) => {
      dictation.stop();
      const elapsed = answerStartedAt ? (Date.now() - answerStartedAt) / 1000 : null;
      let text = liveText.trim();
      if (!text) {
        if (!fromTimeout || mode !== 'real') {
          setError('답변을 말하거나 입력한 뒤 제출해 주세요.');
          setPhase('review');
          return;
        }
        text = '(시간 안에 답변하지 못했습니다.)';
      }

      setDeadline(null);
      setPhase('evaluating');
      setError(null);
      const formData = new FormData();
      formData.set('sessionId', sessionId);
      formData.set('answer', text);
      if (elapsed) formData.set('durationSeconds', String(Math.round(elapsed)));
      if (retry) formData.set('retryOf', retry.originalId);
      formData.set('inputMode', spoke ? 'voice' : 'text');

      startTransition(async () => {
        const result = await submitInterviewAnswer(formData);
        if (!result.ok) {
          setFinalText(text);
          setError(result.error);
          setPhase('review');
          return;
        }

        setLastAnswer(result.answer);
        if (retry) {
          setCompareTo(retry.previous);
          setPhase('feedback');
          return;
        }

        setCompareTo(null);
        setUpcoming(result.nextStep);
        setSessionDone(result.completed);

        if (mode === 'practice') {
          setPhase('feedback');
          return;
        }

        if (result.completed || !result.nextStep) {
          setPhase('done');
          speaker.speak('수고하셨습니다. 이상으로 면접을 마치겠습니다.');
          return;
        }

        const next = result.nextStep;
        setStep(next);
        const prefix =
          next.kind === 'follow_up'
            ? ''
            : ACKNOWLEDGEMENTS[result.answer.sequence % ACKNOWLEDGEMENTS.length];
        ask(next.question, prepFor(next, false), prefix);
      });
    },
    [answerStartedAt, ask, dictation, liveText, mode, prepFor, retry, sessionId, speaker, spoke],
  );

  const onTimeoutRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    onTimeoutRef.current = () => {
      if (phase === 'prep') beginAnswering();
      else if (phase === 'answering' && mode === 'real') submit(true);
    };
  }, [beginAnswering, mode, phase, submit]);

  useEffect(() => {
    if (deadline === null) return;
    let fired = false;
    const timer = window.setInterval(() => {
      const left = (deadline - Date.now()) / 1000;
      setRemaining(left);
      if (left <= 0 && !fired) {
        fired = true;
        onTimeoutRef.current();
      }
    }, 250);
    return () => window.clearInterval(timer);
  }, [deadline]);

  function start() {
    if (retry) {
      ask(retry.question, prepFor(null, true), '같은 질문에 다시 답해 보겠습니다.');
      return;
    }
    if (!step) return;
    const intro =
      step.kind === 'main' && step.questionIndex === 0
        ? `안녕하세요. ${organization} ${targetRole} 면접을 시작하겠습니다. 편하게 답변해 주세요. 첫 질문입니다.`
        : '이어서 진행하겠습니다.';
    ask(step.question, prepFor(step, false), intro);
  }

  function retryLast() {
    if (!lastAnswer) return;
    const originalId = lastAnswer.retry_of ?? lastAnswer.id;
    const target: RetryTarget = {
      originalId,
      question: lastAnswer.question,
      questionIndex: lastAnswer.question_index,
      previous: lastAnswer,
    };
    setRetry(target);
    ask(target.question, prepFor(null, true), '같은 질문에 다시 답해 보겠습니다.');
  }

  function continueFlow() {
    setRetry(null);
    setCompareTo(null);
    if (sessionDone || !upcoming) {
      goToReport();
      return;
    }
    setStep(upcoming);
    ask(upcoming.question, prepFor(upcoming, false));
  }

  const totalForPhase = phase === 'prep' ? prepFor(step, Boolean(retry)) : answerSeconds;
  const progressPercent =
    deadline && totalForPhase > 0 ? Math.max(0, Math.min(100, (remaining / totalForPhase) * 100)) : 0;
  const overtime = phase === 'answering' && remaining < 0;

  return (
    <div className="space-y-6">
      <section className="border border-line bg-card p-6">
        <div className="flex flex-wrap items-center gap-4">
          <div
            className={`flex h-16 w-16 items-center justify-center rounded-full bg-accent text-xl font-bold text-white ${
              speaker.speaking ? 'animate-pulse ring-4 ring-accent/30' : ''
            }`}
            aria-hidden
          >
            면
          </div>
          <div className="flex-1">
            <p className="font-semibold">{interviewerLabel}</p>
            <p className="text-xs text-ink-soft">
              {interviewerTitle} · {organization} {targetRole}
            </p>
          </div>
          <div className="text-right text-xs text-ink-soft">
            <p>
              {retry
                ? '다시 답하기'
                : step
                  ? `질문 ${step.questionIndex + 1} / ${plannedCount}${step.kind === 'follow_up' ? ' · 꼬리질문' : ''}`
                  : '면접 종료'}
            </p>
            <p>{mode === 'real' ? '실전 모드' : '연습 모드'}</p>
          </div>
        </div>

        {phase !== 'ready' && phase !== 'done' && currentQuestion ? (
          <div className="mt-5 border-l-4 border-accent bg-paper p-4">
            {showQuestionText || phase === 'review' || phase === 'feedback' ? (
              <p className="text-lg font-semibold leading-8">{currentQuestion}</p>
            ) : (
              <p className="text-sm text-ink-soft">질문 글자를 숨겼습니다. 귀로 듣고 답해 보세요.</p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => speaker.speak(currentQuestion)}
                className="border border-line bg-card px-3 py-1 text-xs font-semibold"
              >
                질문 다시 듣기
              </button>
              <button
                type="button"
                onClick={() => setShowQuestionText((value) => !value)}
                className="border border-line bg-card px-3 py-1 text-xs font-semibold"
              >
                {showQuestionText ? '질문 글자 숨기기' : '질문 글자 보기'}
              </button>
            </div>
          </div>
        ) : null}

        {mode === 'practice' && planItem && (phase === 'prep' || phase === 'answering' || phase === 'review') ? (
          <details className="mt-4 border border-line bg-paper p-3 text-sm">
            <summary className="cursor-pointer font-semibold">질문 의도 힌트 (연습 모드)</summary>
            <p className="mt-2">
              <span className="font-semibold">평가 역량</span> {planItem.competency}
            </p>
            <p className="mt-1">{planItem.intent}</p>
            <ul className="mt-2 list-disc pl-5 text-ink-soft">
              {planItem.lookFor.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {phase === 'ready' ? (
        <section className="space-y-4 border border-line bg-card p-6">
          <h2 className="text-lg font-semibold">시작 전 확인</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-ink-soft">
            <li>면접관이 질문을 읽으면 준비 시간({prepSeconds}초)이 지나고 답변 시간({answerSeconds}초)이 시작됩니다.</li>
            <li>
              {mode === 'real'
                ? '실전 모드는 시간이 끝나면 자동 제출되고, 점수는 마지막 리포트에서 한 번에 공개됩니다.'
                : '연습 모드는 답변마다 바로 채점하고, 같은 질문에 다시 답해 점수 변화를 볼 수 있습니다.'}
            </li>
            <li>조용한 곳에서 실제 면접처럼 소리 내어 답하세요. 학교·지역·나이·가족 이야기는 피하세요.</li>
          </ul>
          <div className="flex flex-wrap gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={useVoice && dictation.supported}
                disabled={!dictation.supported}
                onChange={(event) => setUseVoice(event.target.checked)}
              />
              음성으로 답변 (말하면 자동 받아쓰기)
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={showQuestionText}
                onChange={(event) => setShowQuestionText(event.target.checked)}
              />
              질문 글자 함께 보기
            </label>
          </div>
          {!dictation.supported ? (
            <p className="text-xs text-ink-soft">
              이 브라우저는 음성 인식을 지원하지 않아 직접 입력으로 진행합니다. (크롬·엣지 권장)
            </p>
          ) : null}
          <button
            type="button"
            onClick={start}
            className="bg-accent px-6 py-3 text-sm font-semibold text-white"
          >
            면접장 입장
          </button>
        </section>
      ) : null}

      {phase === 'asking' ? (
        <section className="border border-line bg-card p-6 text-sm text-ink-soft">
          면접관이 질문하고 있습니다. 잘 듣고 답변을 구상하세요.
          <button
            type="button"
            onClick={() => {
              speaker.stop();
              beginPrep(prepFor(step, Boolean(retry)));
            }}
            className="ml-3 font-semibold text-accent"
          >
            건너뛰기
          </button>
        </section>
      ) : null}

      {phase === 'prep' || phase === 'answering' ? (
        <section className="border border-line bg-card p-6">
          <div className="flex items-end justify-between">
            <p className="text-sm font-semibold">
              {phase === 'prep' ? '준비 시간' : overtime ? '권장 시간 초과' : '답변 시간'}
            </p>
            <p className={`text-4xl font-bold tabular-nums ${overtime ? 'text-accent-deep' : ''}`}>
              {overtime ? `+${formatSeconds(-remaining)}` : formatSeconds(remaining)}
            </p>
          </div>
          <div className="mt-3 h-2 bg-wash">
            <div className="h-2 bg-accent transition-[width]" style={{ width: `${progressPercent}%` }} />
          </div>

          {phase === 'prep' ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="text-sm text-ink-soft">
                결론 한 문장 → 상황 → 내 행동 → 결과(숫자) → 직무 연결 순서로 떠올려 보세요.
              </p>
              <button
                type="button"
                onClick={beginAnswering}
                className="bg-accent px-4 py-2 text-sm font-semibold text-white"
              >
                바로 답변 시작
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex items-center gap-3 text-sm">
                {dictation.listening ? (
                  <span className="flex items-center gap-2 font-semibold text-accent">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-accent" /> 듣고 있어요
                  </span>
                ) : (
                  <span className="text-ink-soft">직접 입력 중</span>
                )}
                {dictation.supported ? (
                  <button
                    type="button"
                    onClick={() => (dictation.listening ? dictation.stop() : dictation.start())}
                    className="border border-line bg-paper px-3 py-1 text-xs font-semibold"
                  >
                    {dictation.listening ? '마이크 끄기' : '마이크 켜기'}
                  </button>
                ) : null}
              </div>
              <textarea
                value={liveText}
                onChange={(event) => setFinalText(event.target.value)}
                readOnly={dictation.listening}
                rows={7}
                maxLength={3000}
                placeholder={
                  dictation.listening ? '말씀하시면 여기에 받아 적습니다.' : '답변을 입력하세요.'
                }
                className="w-full border border-line bg-paper px-3 py-3 text-sm leading-6"
              />
              <p className="text-xs text-ink-soft">
                {liveMetrics.chars}자 · 군말 {liveMetrics.fillerCount}회
                {liveMetrics.charsPerMinute ? ` · 분당 ${liveMetrics.charsPerMinute}자` : ''}
              </p>
              {liveBlindFlags.length > 0 ? (
                <p className="text-xs font-semibold text-accent-deep">
                  블라인드 주의: {liveBlindFlags.map((flag) => flag.label).join(', ')}
                </p>
              ) : null}
              {dictation.error ? <p className="text-xs">{dictation.error}</p> : null}
              <button
                type="button"
                onClick={() => submit(false)}
                className="bg-accent px-5 py-3 text-sm font-semibold text-white"
              >
                답변 완료
              </button>
            </div>
          )}
        </section>
      ) : null}

      {phase === 'review' ? (
        <section className="space-y-3 border border-line bg-card p-6">
          {error ? <p className="border border-line bg-wash p-3 text-sm">{error}</p> : null}
          <textarea
            value={finalText}
            onChange={(event) => setFinalText(event.target.value)}
            rows={7}
            maxLength={3000}
            className="w-full border border-line bg-paper px-3 py-3 text-sm leading-6"
          />
          {liveBlindFlags.length > 0 ? (
            <p className="text-xs font-semibold text-accent-deep">
              블라인드 주의: {liveBlindFlags.map((flag) => flag.label).join(', ')}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => submit(false)}
            className="bg-accent px-5 py-3 text-sm font-semibold text-white"
          >
            다시 제출
          </button>
        </section>
      ) : null}

      {phase === 'evaluating' ? (
        <section className="border border-line bg-card p-6 text-sm">
          <p className="font-semibold">
            {mode === 'real' && !retry ? '면접관이 메모하고 있습니다…' : '채점 기준표로 답변을 평가하고 있습니다…'}
          </p>
          <p className="mt-1 text-ink-soft">보통 5~15초 걸립니다.</p>
        </section>
      ) : null}

      {phase === 'feedback' && lastAnswer ? (
        <section className="space-y-5 border border-line bg-card p-6">
          <AnswerFeedback answer={lastAnswer} previous={compareTo} />
          <div className="flex flex-wrap gap-3 border-t border-line pt-5">
            <button
              type="button"
              onClick={retryLast}
              className="border border-accent px-5 py-3 text-sm font-semibold text-accent"
            >
              같은 질문 다시 답하기
            </button>
            <button
              type="button"
              onClick={continueFlow}
              className="bg-accent px-5 py-3 text-sm font-semibold text-white"
            >
              {sessionDone || !upcoming
                ? '최종 리포트 보기'
                : upcoming.kind === 'follow_up'
                  ? '꼬리질문 받기'
                  : '다음 질문'}
            </button>
          </div>
        </section>
      ) : null}

      {phase === 'done' ? (
        <section className="space-y-4 border border-line bg-card p-6">
          <h2 className="text-lg font-semibold">면접이 끝났습니다. 수고하셨습니다.</h2>
          <p className="text-sm text-ink-soft">
            항목별 점수, 근거, 추천 답변, 반복해서 지적된 습관을 리포트로 정리했습니다.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={goToReport}
              className="bg-accent px-5 py-3 text-sm font-semibold text-white"
            >
              최종 리포트 보기
            </button>
            <Link href="/interview" className="border border-line px-5 py-3 text-sm font-semibold">
              새 면접 시작
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
