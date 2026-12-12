/**
 * 브라우저에도 노출되는 값.
 * anon key는 RLS로 보호되므로 공개해도 됩니다. service_role은 넣지 마세요.
 */
function pick(...values: Array<string | undefined>): string {
  for (const value of values) {
    const trimmed = value?.trim();
    if (trimmed) {
      return trimmed;
    }
  }
  return '';
}

export const publicEnv = {
  supabaseUrl: pick(process.env.NEXT_PUBLIC_SUPABASE_URL),
  supabaseAnonKey: pick(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
};

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);
}
