'use server';

import { redirect } from 'next/navigation';

import { usageLimits } from '@/config/limits';
import { getOwnDiscussion } from '@/lib/discussions';
import { getOwnDocument } from '@/lib/documents';
import {
  generateDiscussionOpening,
  generateDiscussionReply,
  type DiscussionReply,
} from '@/lib/llm';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getUsageSnapshot, type UsageSnapshot } from '@/lib/usage';

export type StartDiscussionState = { error: string };
export type DiscussionTurnResult =
  | {
      ok: true;
      reply: DiscussionReply;
      userContent: string;
      usage: UsageSnapshot;
      completed: boolean;
    }
  | { ok: false; error: string; usage?: UsageSnapshot };

const PRESET_TOPICS: Record<string, string> = {
  politics: '공공정책의 효율성과 민주적 정당성은 어떻게 균형을 이뤄야 하는가',
  economy: '경제 성장과 분배 정책의 우선순위를 어떻게 정해야 하는가',
  ai: '생성형 AI의 혁신과 안전 규제는 어디에서 균형을 이뤄야 하는가',
  science: '과학기술 정책에서 불확실성을 어떻게 설명하고 결정해야 하는가',
  society: '사회적 갈등에서 개인의 자유와 공동체 책임을 어떻게 조정해야 하는가',
  culture: '문화 콘텐츠의 창작 자유와 사회적 책임은 어떻게 공존해야 하는가',
};

function clip(value: FormDataEntryValue | null, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

export async function startDiscussion(
  _previous: StartDiscussionState,
  formData: FormData,
): Promise<StartDiscussionState> {
  const user = await getSessionUser();
  if (!user) return { error: '로그인이 필요합니다.' };

  const category = clip(formData.get('category'), 40) || 'custom';
  const customTopic = clip(formData.get('customTopic'), 400);
  const documentId = clip(formData.get('documentId'), 60);
  const document = documentId ? await getOwnDocument(documentId) : null;
  const topic =
    customTopic ||
    document?.debate_topic ||
    PRESET_TOPICS[category] ||
    document?.title ||
    '';

  if (!topic) return { error: '토론 주제를 입력해 주세요.' };

  try {
    const opening = await generateDiscussionOpening({
      userId: user.id,
      category,
      topic,
      sourceText:
        document?.extracted_text.slice(0, usageLimits.documentMaxChars) ?? '',
    });

    const supabase = await createClient();
    const { data: session, error } = await supabase
      .from('discussion_sessions')
      .insert({
        user_id: user.id,
        source_document_id: document?.id ?? null,
        category,
        topic,
        max_user_turns: usageLimits.discussionMaxTurns,
      })
      .select('id')
      .single();
    if (error || !session) {
      return {
        error:
          '토론방을 만들지 못했습니다. 008_live_discussions.sql을 확인해 주세요.',
      };
    }

    const content = `${opening.data.opening}\n\n${opening.data.firstQuestion}`;
    const { error: turnError } = await supabase.from('discussion_turns').insert({
      session_id: session.id,
      user_id: user.id,
      sequence: 1,
      role: 'assistant',
      content,
      question_type: opening.data.questionType,
    });
    if (turnError) {
      console.error('[discussion-opening]', turnError.message);
    }

    redirect(`/discussion/${session.id}`);
  } catch (error) {
    // redirect()는 예외로 제어 흐름을 끝내므로 그대로 전달
    if (
      typeof error === 'object' &&
      error !== null &&
      'digest' in error &&
      String((error as { digest?: unknown }).digest).startsWith('NEXT_REDIRECT')
    ) {
      throw error;
    }
    return {
      error:
        error instanceof Error ? error.message : '토론방 생성에 실패했습니다.',
    };
  }
}

export async function replyDiscussion(
  formData: FormData,
): Promise<DiscussionTurnResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: '로그인이 필요합니다.' };

  const sessionId = clip(formData.get('sessionId'), 60);
  const answer = clip(formData.get('answer'), 3000);
  if (!answer) return { ok: false, error: '답변을 입력해 주세요.' };

  const discussion = await getOwnDiscussion(sessionId);
  if (!discussion) return { ok: false, error: '토론방을 찾지 못했습니다.' };
  if (discussion.session.status === 'completed') {
    return { ok: false, error: '이미 종료된 토론입니다.' };
  }

  const userTurnCount = discussion.turns.filter(
    (turn) => turn.role === 'user',
  ).length;
  if (userTurnCount >= discussion.session.max_user_turns) {
    return { ok: false, error: '이 토론의 최대 턴에 도달했습니다.' };
  }

  const usageBefore = await getUsageSnapshot(user.id);
  if (!usageBefore.allowed) {
    return {
      ok: false,
      error: usageBefore.blockReason ?? '사용 한도를 초과했습니다.',
      usage: usageBefore,
    };
  }

  const document = discussion.session.source_document_id
    ? await getOwnDocument(discussion.session.source_document_id)
    : null;
  const history = discussion.turns
    .slice(-10)
    .map(
      (turn) =>
        `${turn.role === 'assistant' ? '진행자' : '사용자'}: ${turn.content}`,
    )
    .join('\n');

  try {
    const result = await generateDiscussionReply({
      userId: user.id,
      category: discussion.session.category,
      topic: discussion.session.topic,
      sourceText:
        document?.extracted_text.slice(0, usageLimits.documentMaxChars) ?? '',
      history,
      answer,
    });

    const nextSequence =
      Math.max(0, ...discussion.turns.map((turn) => turn.sequence)) + 1;
    const completed =
      userTurnCount + 1 >= discussion.session.max_user_turns;
    const assistantContent = `${result.data.response}\n\n${result.data.nextQuestion}`;
    const supabase = await createClient();

    const { error } = await supabase.from('discussion_turns').insert([
      {
        session_id: sessionId,
        user_id: user.id,
        sequence: nextSequence,
        role: 'user',
        content: answer,
      },
      {
        session_id: sessionId,
        user_id: user.id,
        sequence: nextSequence + 1,
        role: 'assistant',
        content: assistantContent,
        analysis_summary: result.data.analysisSummary,
        strengths: result.data.strengths,
        improvements: result.data.improvements,
        question_type: result.data.questionType,
      },
    ]);
    if (error) {
      console.error('[discussion-save]', error.message);
      return { ok: false, error: '토론 내용을 저장하지 못했습니다.' };
    }

    await supabase
      .from('discussion_sessions')
      .update({
        status: completed ? 'completed' : 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('id', sessionId)
      .eq('user_id', user.id);

    return {
      ok: true,
      reply: result.data,
      userContent: answer,
      usage: await getUsageSnapshot(user.id),
      completed,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : '토론 답변을 분석하지 못했습니다.',
      usage: await getUsageSnapshot(user.id),
    };
  }
}

