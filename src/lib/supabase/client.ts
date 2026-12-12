import { createBrowserClient } from '@supabase/ssr';

import { isSupabaseConfigured, publicEnv } from '@/config/publicEnv';
import type { Database } from '@/types/database';

export function createClient() {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase 환경변수가 없습니다.');
  }

  return createBrowserClient<Database>(
    publicEnv.supabaseUrl,
    publicEnv.supabaseAnonKey,
  );
}
