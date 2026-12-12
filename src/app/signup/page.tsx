import Link from 'next/link';

import { AuthForm } from '@/components/AuthForm';
import { isSupabaseConfigured } from '@/config/publicEnv';

export const instant = false;

type SignupPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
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
          회원가입
        </h1>
        <p className="mt-2 text-sm leading-6 text-ink-soft">
          이메일과 비밀번호로 시작합니다. 실명·주민번호는 받지 않습니다.
        </p>

        {!isSupabaseConfigured() ? (
          <p className="mt-6 border border-line bg-card px-4 py-3 text-sm text-ink-soft">
            Supabase URL·anon key를 `.env`에 넣고, `supabase/migrations/001_profiles.sql`을
            실행한 뒤 다시 시도해 주세요.
          </p>
        ) : (
          <div className="mt-8">
            <AuthForm mode="signup" nextPath={nextPath} />
          </div>
        )}
      </main>
    </div>
  );
}
