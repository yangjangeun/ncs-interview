import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

import { isSupabaseConfigured, publicEnv } from '@/config/publicEnv';
import type { Database } from '@/types/database';
import type { Profile } from '@/types/database';

export async function createClient() {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase 환경변수가 없습니다.');
  }

  const cookieStore = await cookies();

  return createServerClient<Database>(
    publicEnv.supabaseUrl,
    publicEnv.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Server Component에서 set은 무시될 수 있음. 미들웨어가 세션을 갱신합니다.
          }
        },
      },
    },
  );
}

export async function getSessionUser() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function getOwnProfile(): Promise<Profile | null> {
  const user = await getSessionUser();
  if (!user) {
    return null;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('profiles')
    .select(
      'id, email, display_name, target_org, target_role, experience_summary, motivation, created_at, updated_at',
    )
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[profile]', error.message);
    return null;
  }

  return data;
}
