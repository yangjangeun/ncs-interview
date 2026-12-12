'use client';

import { useActionState } from 'react';

import { updateCandidateBrief, type AuthFormState } from '@/app/auth/actions';

const initialState: AuthFormState = { error: '' };

type CandidateBriefFormProps = {
  targetOrg: string;
  targetRole: string;
  experienceSummary: string;
  motivation: string;
};

export function CandidateBriefForm({
  targetOrg,
  targetRole,
  experienceSummary,
  motivation,
}: CandidateBriefFormProps) {
  const [state, formAction, pending] = useActionState(updateCandidateBrief, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="targetOrg" className="text-sm font-semibold text-ink">
          지원 기관 (연습용)
        </label>
        <input
          id="targetOrg"
          name="targetOrg"
          type="text"
          defaultValue={targetOrg}
          maxLength={80}
          required
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
          placeholder="예: 가상의 광역시 상수도사업단"
        />
      </div>
      <div>
        <label htmlFor="targetRole" className="text-sm font-semibold text-ink">
          지원 직무
        </label>
        <input
          id="targetRole"
          name="targetRole"
          type="text"
          defaultValue={targetRole}
          maxLength={80}
          required
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
          placeholder="예: 일반행정 신입"
        />
      </div>
      <div>
        <label htmlFor="experienceSummary" className="text-sm font-semibold text-ink">
          경험 요약
        </label>
        <textarea
          id="experienceSummary"
          name="experienceSummary"
          defaultValue={experienceSummary}
          maxLength={800}
          rows={4}
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
          placeholder="실명·주민번호·연락처는 적지 마세요."
        />
      </div>
      <div>
        <label htmlFor="motivation" className="text-sm font-semibold text-ink">
          지원 동기
        </label>
        <textarea
          id="motivation"
          name="motivation"
          defaultValue={motivation}
          maxLength={800}
          rows={4}
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </div>
      {state.error ? <p className="text-sm text-ink-soft">{state.error}</p> : null}
      <button
        type="submit"
        disabled={pending}
        className="bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-deep disabled:opacity-60"
      >
        {pending ? '저장 중…' : '지원 요약 저장'}
      </button>
    </form>
  );
}
