/**
 * 사용량 조회·한도 검사·DB 기록.
 * 프롬프트/응답 원문은 저장하지 않습니다.
 */
import { usageLimits } from '@/config/limits';
import { isSupabaseConfigured } from '@/config/publicEnv';
import type { LlmUsageLog } from '@/lib/llm';
import { createClient } from '@/lib/supabase/server';

export type UsageSnapshot = {
  dailyUsed: number;
  monthlyUsed: number;
  dailyLimit: number;
  monthlyLimit: number;
  dailyRemaining: number;
  monthlyRemaining: number;
  allowed: boolean;
  blockReason: string | null;
};

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

/** Asia/Seoul 기준 오늘 00:00, 이번 달 1일 00:00 (ISO) */
export function kstRangeStarts(now = new Date()): {
  dayStartIso: string;
  monthStartIso: string;
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';

  return {
    dayStartIso: `${year}-${month}-${day}T00:00:00+09:00`,
    monthStartIso: `${year}-${month}-01T00:00:00+09:00`,
  };
}

function emptyAllowedSnapshot(): UsageSnapshot {
  return {
    dailyUsed: 0,
    monthlyUsed: 0,
    dailyLimit: usageLimits.daily,
    monthlyLimit: usageLimits.monthly,
    dailyRemaining: usageLimits.daily,
    monthlyRemaining: usageLimits.monthly,
    allowed: true,
    blockReason: null,
  };
}

export async function getUsageSnapshot(userId: string): Promise<UsageSnapshot> {
  if (!isSupabaseConfigured() || !isUuid(userId)) {
    return emptyAllowedSnapshot();
  }

  const { dayStartIso, monthStartIso } = kstRangeStarts();
  const supabase = await createClient();

  const [dailyRes, monthlyRes] = await Promise.all([
    supabase
      .from('llm_usage_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', dayStartIso),
    supabase
      .from('llm_usage_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gte('created_at', monthStartIso),
  ]);

  if (dailyRes.error || monthlyRes.error) {
    console.error('[usage]', dailyRes.error?.message ?? monthlyRes.error?.message);
    // 조회 실패 시 LLM을 열어 두지 않고 막습니다.
    return {
      ...emptyAllowedSnapshot(),
      allowed: false,
      blockReason: '사용량을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    };
  }

  const dailyUsed = dailyRes.count ?? 0;
  const monthlyUsed = monthlyRes.count ?? 0;
  const dailyRemaining = Math.max(0, usageLimits.daily - dailyUsed);
  const monthlyRemaining = Math.max(0, usageLimits.monthly - monthlyUsed);

  let allowed = true;
  let blockReason: string | null = null;

  if (dailyUsed >= usageLimits.daily) {
    allowed = false;
    blockReason = `오늘 사용 한도(${usageLimits.daily}회)에 도달했습니다. 내일 다시 이용해 주세요.`;
  } else if (monthlyUsed >= usageLimits.monthly) {
    allowed = false;
    blockReason = `이번 달 사용 한도(${usageLimits.monthly}회)에 도달했습니다.`;
  }

  return {
    dailyUsed,
    monthlyUsed,
    dailyLimit: usageLimits.daily,
    monthlyLimit: usageLimits.monthly,
    dailyRemaining,
    monthlyRemaining,
    allowed,
    blockReason,
  };
}

export async function assertCanUseLlm(userId: string): Promise<UsageSnapshot> {
  const snapshot = await getUsageSnapshot(userId);
  if (!snapshot.allowed) {
    throw new Error(snapshot.blockReason ?? '사용 한도를 초과했습니다.');
  }
  return snapshot;
}

export async function persistLlmUsage(entry: LlmUsageLog): Promise<void> {
  console.info('[llm-usage]', JSON.stringify(entry));

  if (!isSupabaseConfigured() || !isUuid(entry.userId)) {
    return;
  }

  const supabase = await createClient();
  const { error } = await supabase.from('llm_usage_logs').insert({
    user_id: entry.userId,
    model: entry.model,
    purpose: entry.purpose,
    prompt_tokens: entry.promptTokens,
    completion_tokens: entry.completionTokens,
    total_tokens: entry.totalTokens,
  });

  if (error) {
    console.error('[llm-usage-db]', error.message);
  }
}
