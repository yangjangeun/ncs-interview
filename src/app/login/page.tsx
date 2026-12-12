import Link from 'next/link';

import { AuthForm } from '@/components/AuthForm';
import { isSupabaseConfigured } from '@/config/publicEnv';

/** 로그인 직후 리다이렉트에 searchParams가 필요합니다. */
export const instant = false;

type LoginPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const nextPath =
    params.next && params.next.startsWith('/') && !params.next.startsWith('//')
      ? params.next
      : '/interview';

  return (
    <div className="min-h-full bg-paper text-ink">
      <header className="mx-auto flex w-full max-w-md items-center justify-between px-6 py-6">
        <Link
          href="/"
          className="font-[family-name:var(--font-display-kr)] text-xl font-bold"
        >
          공면연습
        </Link>
      </header>

      <main className="mx-auto w-full max-w-md px-6 pb-16">
        <h1 className="font-[family-name:var(--font-display-kr)] text-3xl font-bold">
          로그인
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          연습 기록은 본인 계정에만 연결됩니다.
        </p>

        {!isSupabaseConfigured() ? (
          <p className="mt-6 border border-line bg-card px-4 py-3 text-sm text-ink-soft">
            Supabase URL·anon key를 `.env`에 넣고, `supabase/migrations/001_profiles.sql`을
            실행한 뒤 다시 시도해 주세요.
          </p>
        ) : (
          <div className="mt-8">
            <AuthForm mode="login" nextPath={nextPath} />
          </div>
        )}
      </main>
    </div>
  );
}
