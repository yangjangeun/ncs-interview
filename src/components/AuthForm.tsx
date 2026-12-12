'use client';

import Link from 'next/link';
import { useActionState } from 'react';

import {
  signIn,
  signUp,
  type AuthFormState,
} from '@/app/auth/actions';

const initialState: AuthFormState = { error: '' };

type AuthFormProps = {
  mode: 'login' | 'signup';
  nextPath: string;
};

export function AuthForm({ mode, nextPath }: AuthFormProps) {
  const action = mode === 'login' ? signIn : signUp;
  const [state, formAction, pending] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-4 border border-line bg-card p-6">
      <input type="hidden" name="next" value={nextPath} />

      {mode === 'signup' ? (
        <div>
          <label htmlFor="displayName" className="text-sm font-semibold text-ink">
            표시 이름
          </label>
          <input
            id="displayName"
            name="displayName"
            type="text"
            autoComplete="nickname"
            className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
            placeholder="예: 김연습"
          />
        </div>
      ) : null}

      <div>
        <label htmlFor="email" className="text-sm font-semibold text-ink">
          이메일
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
        />
      </div>

      <div>
        <label htmlFor="password" className="text-sm font-semibold text-ink">
          비밀번호
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          className="mt-2 w-full border border-line bg-paper px-3 py-2 text-sm outline-none focus:border-accent"
        />
        {mode === 'signup' ? (
          <p className="mt-1 text-xs text-ink-soft">8자 이상</p>
        ) : null}
      </div>

      {state.error ? (
        <p className="border border-line bg-wash px-3 py-2 text-sm text-ink-soft">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-accent px-5 py-3 text-sm font-semibold text-white transition hover:bg-accent-deep disabled:opacity-60"
      >
        {pending
          ? '처리 중…'
          : mode === 'login'
            ? '로그인'
            : '회원가입'}
      </button>

      <p className="text-sm text-ink-soft">
        {mode === 'login' ? (
          <>
            계정이 없으면{' '}
            <Link href={`/signup?next=${encodeURIComponent(nextPath)}`} className="font-semibold text-accent">
              회원가입
            </Link>
          </>
        ) : (
          <>
            이미 계정이 있으면{' '}
            <Link href={`/login?next=${encodeURIComponent(nextPath)}`} className="font-semibold text-accent">
              로그인
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
