'use client';

import { useActionState } from 'react';

import { uploadMaterial, type MaterialFormState } from './actions';

const initialState: MaterialFormState = { error: '' };

export function MaterialUploadForm({ maxMb }: { maxMb: number }) {
  const [state, action, pending] = useActionState(uploadMaterial, initialState);

  return (
    <form action={action} className="space-y-5 border border-line bg-card p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="kind" className="text-sm font-semibold">자료 종류</label>
          <select
            id="kind"
            name="kind"
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm"
          >
            <option value="cover_letter">자기소개서</option>
            <option value="resume">이력서</option>
            <option value="job_posting">채용 공고</option>
            <option value="article">기사</option>
            <option value="bill">법안·정책 자료</option>
            <option value="other">논문·연구자료·기타</option>
          </select>
        </div>
        <div>
          <label htmlFor="title" className="text-sm font-semibold">자료 제목</label>
          <input
            id="title"
            name="title"
            required
            maxLength={120}
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm"
            placeholder="예: 한국전력 사무직 자기소개서"
          />
        </div>
        <div>
          <label htmlFor="organization" className="text-sm font-semibold">
            응시 기관·회사
          </label>
          <input
            id="organization"
            name="organization"
            maxLength={120}
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm"
            placeholder="예: 한국전력공사"
          />
        </div>
        <div>
          <label htmlFor="targetRole" className="text-sm font-semibold">지원 직무</label>
          <input
            id="targetRole"
            name="targetRole"
            maxLength={120}
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm"
            placeholder="예: 사무·행정"
          />
        </div>
      </div>

      <div>
        <label htmlFor="file" className="text-sm font-semibold">파일</label>
        <input
          id="file"
          name="file"
          type="file"
          accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          className="mt-2 block w-full border border-line bg-paper px-3 py-3 text-sm"
        />
        <p className="mt-1 text-xs text-ink-soft">
          PDF·DOCX·TXT·MD, 최대 {maxMb}MB. 스캔 이미지 PDF는 직접 붙여 넣으세요.
        </p>
      </div>

      <div>
        <label htmlFor="pastedText" className="text-sm font-semibold">
          또는 내용 직접 붙여 넣기
        </label>
        <textarea
          id="pastedText"
          name="pastedText"
          rows={8}
          className="mt-2 w-full border border-line bg-paper px-3 py-3 text-sm leading-6"
          placeholder="개인정보를 지운 뒤 자소서, 공고, 기사 등의 내용을 붙여 넣으세요."
        />
      </div>

      {state.error ? (
        <p className="border border-line bg-wash px-3 py-2 text-sm text-ink-soft">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="bg-accent px-5 py-3 text-sm font-semibold text-white hover:bg-accent-deep disabled:opacity-60"
      >
        {pending ? '자료 읽고 분석 중…' : '자료 저장하고 분석'}
      </button>
    </form>
  );
}
