'use client';

import { useActionState } from 'react';

import { updateDisplayName, type AuthFormState } from '@/app/auth/actions';

const initialState: AuthFormState = { error: '' };

type AccountNameFormProps = {
  initialName: string;
};

export function AccountNameForm({ initialName }: AccountNameFormProps) {
  const [state, formAction, pending] = useActionState(updateDisplayName, initialState);

  return (
    <form action={formAction} className="space-y-3">
      <label htmlFor="displayName" className="text-sm font-semibold text-ink">
        표시 이름
      </label>
      <input
        id="displayName"
        name="displayName"
        type="text"
        defaultValue={initialName}
        maxLength={40}
        className="w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
      />
      {state.error ? (
        <p className="text-sm text-ink-soft">{state.error}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="bg-accent px-4 py-2 text-sm font-semibold text-white hover:bg-accent-deep disabled:opacity-60"
      >
        {pending ? '저장 중…' : '이름 저장'}
      </button>
    </form>
  );
}
