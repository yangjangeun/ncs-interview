import Link from 'next/link';

import { signOut } from '@/app/auth/actions';
import { isSupabaseConfigured } from '@/config/publicEnv';
import { getOwnProfile, getSessionUser } from '@/lib/supabase/server';

export async function SiteHeader() {
  const configured = isSupabaseConfigured();
  const user = configured ? await getSessionUser() : null;
  const profile = user ? await getOwnProfile() : null;
  const label = profile?.display_name || profile?.email || user?.email || null;

  return (
    <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
      <Link
        href="/"
        className="font-[family-name:var(--font-display-kr)] text-2xl font-bold tracking-tight text-ink"
      >
        공면연습
      </Link>

      <nav className="flex flex-wrap items-center justify-end gap-3 text-sm">
        <Link href="/interview" className="font-semibold text-accent hover:text-accent-deep">
          실전 모의면접
        </Link>
        <Link href="/materials" className="text-ink-soft hover:text-ink">
          자료실
        </Link>
        <Link href="/practice" className="text-ink-soft hover:text-ink">
          한 문항 연습
        </Link>
        <Link href="/discussion" className="text-ink-soft hover:text-ink">
          심화 학습
        </Link>
        {user ? (
          <>
            <Link href="/history" className="text-ink-soft hover:text-ink">
              면접 기록
            </Link>
            <Link href="/account" className="text-ink-soft hover:text-ink">
              {label ?? '내 정보'}
            </Link>
            <form action={signOut}>
              <button
                type="submit"
                className="border border-line bg-card px-3 py-1.5 text-ink hover:bg-wash"
              >
                로그아웃
              </button>
            </form>
          </>
        ) : configured ? (
          <>
            <Link href="/login" className="text-ink-soft hover:text-ink">
              로그인
            </Link>
            <Link
              href="/signup"
              className="bg-accent px-3 py-1.5 font-semibold text-white hover:bg-accent-deep"
            >
              회원가입
            </Link>
          </>
        ) : (
          <span className="text-xs text-ink-soft">가입 없이 바로 연습</span>
        )}
      </nav>
    </header>
  );
}
