'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';

import { startInterview, type StartInterviewState } from './actions';

const initialState: StartInterviewState = { error: '' };

type DocumentOption = {
  id: string;
  title: string;
  kind: string;
  organization: string | null;
  targetRole: string | null;
};

type Option = { id: string; label: string };

export function InterviewSetupForm({
  defaultOrganization,
  defaultRole,
  initialDocumentId,
  documents,
  types,
  styles,
  maxQuestions,
  maxFollowUps,
  dailyRemaining,
}: {
  defaultOrganization: string;
  defaultRole: string;
  initialDocumentId?: string;
  documents: DocumentOption[];
  types: Array<Option & { description: string }>;
  styles: Array<Option & { title: string }>;
  maxQuestions: number;
  maxFollowUps: number;
  dailyRemaining: number;
}) {
  const [state, action, pending] = useActionState(startInterview, initialState);
  const [organization, setOrganization] = useState(defaultOrganization);
  const [targetRole, setTargetRole] = useState(defaultRole);
  const [mode, setMode] = useState<'real' | 'practice'>('real');
  const counts = [3, 5, 7, 10].filter((value) => value <= maxQuestions);
  const [count, setCount] = useState(counts.includes(5) ? 5 : (counts[counts.length - 1] ?? 3));
  const estimatedCalls = 1 + count * (1 + maxFollowUps);

  function onDocumentChange(id: string) {
    const document = documents.find((item) => item.id === id);
    if (document?.organization) setOrganization(document.organization);
    if (document?.targetRole) setTargetRole(document.targetRole);
  }

  return (
    <form action={action} className="space-y-6 border border-line bg-card p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          지원 기관
          <input
            name="organization"
            value={organization}
            onChange={(event) => setOrganization(event.target.value)}
            maxLength={80}
            required
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm font-normal"
          />
        </label>
        <label className="block text-sm font-semibold">
          지원 직무
          <input
            name="targetRole"
            value={targetRole}
            onChange={(event) => setTargetRole(event.target.value)}
            maxLength={80}
            required
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm font-normal"
          />
        </label>
      </div>

      <label className="block text-sm font-semibold">
        자소서·채용공고·기관 자료 연결
        <select
          name="documentId"
          defaultValue={initialDocumentId ?? ''}
          onChange={(event) => onDocumentChange(event.target.value)}
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm font-normal"
        >
          <option value="">아래에서 붙여넣거나, 자료 없이 시작</option>
          {documents.map((document) => (
            <option key={document.id} value={document.id}>
              {document.title} · {document.kind}
              {document.organization ? ` · ${document.organization}` : ''}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs font-normal text-ink-soft">
          회원가입 없이 바로 가능합니다. 자세한 자료는
          <Link href="/materials" className="mx-1 text-accent underline">자료실</Link>에서도 올릴 수 있습니다.
        </span>
      </label>

      <label className="block text-sm font-semibold">
        자소서·경험 바로 붙여넣기 (선택)
        <textarea
          name="pastedResume"
          rows={5}
          maxLength={12000}
          className="mt-2 w-full border border-line bg-paper px-3 py-3 text-sm font-normal leading-6"
          placeholder="자기소개서나 주요 경험을 붙여 넣으면 그 내용 기준으로 질문이 만들어집니다."
        />
      </label>

      <fieldset>
        <legend className="text-sm font-semibold">면접 유형</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {types.map((type) => (
            <label
              key={type.id}
              className="flex cursor-pointer gap-3 border border-line bg-paper p-3 text-sm has-[:checked]:border-accent"
            >
              <input
                type="radio"
                name="interviewType"
                value={type.id}
                defaultChecked={type.id === 'mixed'}
                className="mt-1"
              />
              <span>
                <span className="font-semibold">{type.label}</span>
                <span className="block text-xs text-ink-soft">{type.description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-semibold">면접관</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {styles.map((style) => (
            <label
              key={style.id}
              className="flex cursor-pointer gap-3 border border-line bg-paper p-3 text-sm has-[:checked]:border-accent"
            >
              <input
                type="radio"
                name="interviewerStyle"
                value={style.id}
                defaultChecked={style.id === 'practical'}
                className="mt-1"
              />
              <span>
                <span className="font-semibold">{style.label}</span>
                <span className="block text-xs text-ink-soft">{style.title}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <fieldset>
          <legend className="text-sm font-semibold">진행 방식</legend>
          <div className="mt-2 space-y-2 text-sm">
            <label className="flex gap-2">
              <input
                type="radio"
                name="mode"
                value="real"
                checked={mode === 'real'}
                onChange={() => setMode('real')}
              />
              <span>
                <span className="font-semibold">실전 모드</span>
                <span className="block text-xs text-ink-soft">
                  타이머 자동 진행, 피드백은 끝난 뒤 리포트로 한 번에
                </span>
              </span>
            </label>
            <label className="flex gap-2">
              <input
                type="radio"
                name="mode"
                value="practice"
                checked={mode === 'practice'}
                onChange={() => setMode('practice')}
              />
              <span>
                <span className="font-semibold">연습 모드</span>
                <span className="block text-xs text-ink-soft">
                  질문 의도 힌트 공개, 답변마다 바로 채점·다시 답하기
                </span>
              </span>
            </label>
          </div>
        </fieldset>

        <label className="block text-sm font-semibold">
          본 질문 수
          <select
            name="count"
            value={count}
            onChange={(event) => setCount(Number(event.target.value))}
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm font-normal"
          >
            {counts.map((value) => (
              <option key={value} value={value}>
                {value}문항 (꼬리질문 별도)
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs font-normal text-ink-soft">
            예상 AI 분석 최대 {estimatedCalls}회 · 오늘 남은 횟수 {dailyRemaining}회
          </span>
        </label>
      </div>

      {estimatedCalls > dailyRemaining ? (
        <p className="border border-line bg-wash p-3 text-sm">
          꼬리질문까지 모두 받으면 오늘 남은 횟수를 넘을 수 있습니다. 문항 수를 줄이면 끝까지
          진행하기 쉽습니다.
        </p>
      ) : null}

      {state.error ? <p className="border border-line bg-wash p-3 text-sm">{state.error}</p> : null}

      <div className="flex flex-wrap items-center gap-4">
        <button
          disabled={pending}
          className="bg-accent px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? '면접관이 질문을 준비하는 중…' : '모의면접 시작'}
        </button>
        <p className="text-xs text-ink-soft">
          마이크는 브라우저에서만 쓰이며 음성 파일은 저장하지 않습니다. 얼굴·표정은 분석하지 않습니다.
        </p>
      </div>
    </form>
  );
}
