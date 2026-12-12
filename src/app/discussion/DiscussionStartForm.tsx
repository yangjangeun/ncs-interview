'use client';

import { useActionState, useState } from 'react';

import {
  startDiscussion,
  type StartDiscussionState,
} from './actions';

const initialState: StartDiscussionState = { error: '' };

type DocumentOption = {
  id: string;
  title: string;
  organization: string | null;
};

export function DiscussionStartForm({
  documents,
  initialDocumentId,
}: {
  documents: DocumentOption[];
  initialDocumentId?: string;
}) {
  const [state, action, pending] = useActionState(
    startDiscussion,
    initialState,
  );
  const [category, setCategory] = useState(
    initialDocumentId ? 'custom' : 'ai',
  );

  return (
    <form action={action} className="space-y-5 border border-line bg-card p-6">
      <div>
        <label htmlFor="category" className="text-sm font-semibold">
          주제 분야
        </label>
        <select
          id="category"
          name="category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm"
        >
          <option value="politics">정치·공공정책</option>
          <option value="economy">경제</option>
          <option value="ai">AI·기술</option>
          <option value="science">과학</option>
          <option value="society">사회</option>
          <option value="culture">문화</option>
          <option value="custom">직접 입력</option>
        </select>
        {category === 'politics' ? (
          <p className="mt-1 text-xs text-ink-soft">
            정책과 쟁점을 중립적으로 다루며 정당 지지·정치 성향은 판정하지 않습니다.
          </p>
        ) : null}
      </div>

      <div>
        <label htmlFor="customTopic" className="text-sm font-semibold">
          구체적인 토론 주제 (선택)
        </label>
        <textarea
          id="customTopic"
          name="customTopic"
          rows={3}
          maxLength={400}
          className="mt-2 w-full border border-line bg-paper px-3 py-3 text-sm"
          placeholder="비우면 선택한 분야의 추천 주제로 시작합니다."
        />
      </div>

      <div>
        <label htmlFor="documentId" className="text-sm font-semibold">
          논문·연구자료 연결 (선택)
        </label>
        <select
          id="documentId"
          name="documentId"
          defaultValue={initialDocumentId ?? ''}
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm"
        >
          <option value="">자료 없이 토론</option>
          {documents.map((document) => (
            <option key={document.id} value={document.id}>
              {document.title}
              {document.organization ? ` · ${document.organization}` : ''}
            </option>
          ))}
        </select>
      </div>

      {state.error ? (
        <p className="border border-line bg-wash p-3 text-sm">{state.error}</p>
      ) : null}

      <button
        disabled={pending}
        className="bg-accent px-5 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {pending ? '첫 질문 준비 중…' : '실시간 토론 시작'}
      </button>
    </form>
  );
}
