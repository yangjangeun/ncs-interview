'use server';

import { getOwnDocument } from '@/lib/documents';
import {
  generateDebateFeedback,
  type DebateFeedback,
} from '@/lib/llm';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getUsageSnapshot, type UsageSnapshot } from '@/lib/usage';

export type DebateResult =
  | {
      ok: true;
      feedback: DebateFeedback;
      usage: UsageSnapshot;
    }
  | { ok: false; error: string; usage?: UsageSnapshot };

export async function submitDebateArgument(
  formData: FormData,
): Promise<DebateResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: '로그인이 필요합니다.' };

  const documentId = String(formData.get('documentId') ?? '');
  const stanceValue = String(formData.get('stance') ?? '');
  const stance = stanceValue === 'con' ? 'con' : 'pro';
  const argument = String(formData.get('argument') ?? '').trim();
  const document = await getOwnDocument(documentId);

  if (!document?.debate_topic) {
    return { ok: false, error: '토론 자료를 찾지 못했습니다.' };
  }
  if (!argument) return { ok: false, error: '주장을 입력해 주세요.' };
  if (argument.length > 2500) {
    return { ok: false, error: '주장은 2,500자 이하로 입력해 주세요.' };
  }

  const before = await getUsageSnapshot(user.id);
  if (!before.allowed) {
    return {
      ok: false,
      error: before.blockReason ?? '사용 한도를 초과했습니다.',
      usage: before,
    };
  }

  try {
    const result = await generateDebateFeedback({
      userId: user.id,
      topic: document.debate_topic,
      stance,
      argument,
      sourceText: document.extracted_text,
    });

    const supabase = await createClient();
    const { error } = await supabase.from('debate_turns').insert({
      user_id: user.id,
      source_document_id: document.id,
      topic: document.debate_topic,
      stance,
      argument,
      feedback_summary: result.data.summary,
      strengths: result.data.strengths,
      improvements: result.data.improvements,
      counter_argument: result.data.counterArgument,
    });
    if (error) console.error('[debate-turn]', error.message);

    return {
      ok: true,
      feedback: result.data,
      usage: await getUsageSnapshot(user.id),
    };
  } catch (error) {
    const usage = await getUsageSnapshot(user.id);
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : '토론 피드백을 만들지 못했습니다.',
      usage,
    };
  }
}
