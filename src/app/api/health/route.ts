import { NextResponse } from 'next/server';

import { hasAnyLlmKey, llmProviderStatus } from '@/config/env';
import { usageLimits } from '@/config/limits';
import { isSupabaseConfigured } from '@/config/publicEnv';

/** 배포·로컬 점검용. 키 값은 내려주지 않습니다. */
export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'ncs-interview',
    supabaseConfigured: isSupabaseConfigured(),
    llmConfigured: hasAnyLlmKey(),
    providers: llmProviderStatus(),
    usageLimits,
  });
}
