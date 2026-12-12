import { cookies } from 'next/headers';

import { isSupabaseConfigured } from '@/config/publicEnv';
import { getSessionUser } from '@/lib/supabase/server';

const GUEST_COOKIE = 'ncs_guest_id';

export function isGuestActor(actorId: string): boolean {
  return actorId.startsWith('guest_') || actorId === 'dev-anonymous';
}

/** 로그인 사용자면 그 ID, 아니면 브라우저 게스트 ID. 항상 값을 돌려줍니다. */
export async function resolveActorId(): Promise<string> {
  const user = await getSessionUser();
  if (user) return user.id;
  return getOrCreateGuestId();
}

/**
 * 게스트이거나 Supabase가 없으면 서버 메모리에 저장합니다.
 * 로그인 + Supabase 설정일 때만 DB를 씁니다.
 */
export function usesMemoryStore(actorId: string): boolean {
  return isGuestActor(actorId) || !isSupabaseConfigured();
}

export async function getOrCreateGuestId(): Promise<string> {
  const jar = await cookies();
  const existing = jar.get(GUEST_COOKIE)?.value;
  if (existing && existing.startsWith('guest_') && existing.length < 80) {
    return existing;
  }

  const id = `guest_${crypto.randomUUID()}`;
  try {
    jar.set(GUEST_COOKIE, id, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 40,
    });
  } catch (error) {
    // 렌더 중 쿠키 설정이 막히면 이번 요청만 임시 ID를 씁니다.
    console.error('[guest-cookie]', error instanceof Error ? error.message : error);
  }
  return id;
}
