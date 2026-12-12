'use server';

import { usageLimits } from '@/config/limits';
import { isSupabaseConfigured } from '@/config/publicEnv';
import { NCS_COMPETENCIES, pickRandomQuestion } from '@/data/ncsCompetencies';
import { buildCandidateContext } from '@/lib/applicantContext';
import { getOwnDocument } from '@/lib/documents';
import { generateInterviewFeedback, type InterviewFeedback } from '@/lib/llm';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import { getUsageSnapshot, type UsageSnapshot } from '@/lib/usage';

export type PracticeResult =
  | {
      ok: true;
      feedback: InterviewFeedback;
      model: string;
      usage: UsageSnapshot;
      turnId: string | null;
      sessionId: string | null;
      turnIndex: number;
      maxTurns: number;
      canContinue: boolean;
      nextQuestion: string | null;
    }
  | { ok: false; error: string; usage?: UsageSnapshot };

export async function submitPracticeAnswer(formData: FormData): Promise<PracticeResult> {
  let userId = 'dev-anonymous';

  if (isSupabaseConfigured()) {
    const user = await getSessionUser();
    if (!user) {
      return { ok: false, error: '로그인이 필요합니다.' };
    }
    userId = user.id;
  }

  const usageBefore = await getUsageSnapshot(userId);
  if (!usageBefore.allowed) {
    return {
      ok: false,
      error: usageBefore.blockReason ?? '사용 한도를 초과했습니다.',
      usage: usageBefore,
    };
  }

  const competencyId = String(formData.get('competencyId') ?? '');
  const answer = String(formData.get('answer') ?? '').trim();
  const existingSessionId = String(formData.get('sessionId') ?? '').trim() || null;
  const questionOverride = String(formData.get('question') ?? '').trim();
  const documentId = String(formData.get('documentId') ?? '').trim();
  const sourceDocument = documentId ? await getOwnDocument(documentId) : null;

  if (!answer) {
    return { ok: false, error: '답변을 적어 주세요.', usage: usageBefore };
  }
  if (answer.length > 2000) {
    return {
      ok: false,
      error: '답변이 너무 깁니다. 조금 줄여 주세요.',
      usage: usageBefore,
    };
  }

  const competency =
    NCS_COMPETENCIES.find((item) => item.id === competencyId) ?? NCS_COMPETENCIES[0];
  if (!competency) {
    return { ok: false, error: '연습 질문을 찾지 못했습니다.', usage: usageBefore };
  }

  const maxTurns = usageLimits.sessionMaxTurns;
  let sessionId = existingSessionId;
  let turnIndex = 1;
  let question = questionOverride || pickRandomQuestion(competency);

  try {
    if (isSupabaseConfigured() && userId !== 'dev-anonymous') {
      const supabase = await createClient();

      if (sessionId) {
        const { data: session, error: sessionError } = await supabase
          .from('practice_sessions')
          .select('id, status, max_turns, competency_id')
          .eq('id', sessionId)
          .eq('user_id', userId)
          .maybeSingle();

        if (sessionError || !session) {
          return { ok: false, error: '세션을 찾지 못했습니다.', usage: usageBefore };
        }
        if (session.status !== 'active') {
          return { ok: false, error: '이미 끝난 세션입니다.', usage: usageBefore };
        }

        const { count, error: countError } = await supabase
          .from('practice_turns')
          .select('id', { count: 'exact', head: true })
          .eq('session_id', sessionId)
          .eq('user_id', userId);

        if (countError) {
          return { ok: false, error: '세션 상태를 확인하지 못했습니다.', usage: usageBefore };
        }

        turnIndex = (count ?? 0) + 1;
        if (turnIndex > (session.max_turns ?? maxTurns)) {
          return {
            ok: false,
            error: `이 세션은 최대 ${session.max_turns}턴까지입니다.`,
            usage: usageBefore,
          };
        }

        if (!questionOverride) {
          const { data: lastTurn } = await supabase
            .from('practice_turns')
            .select('follow_up_question')
            .eq('session_id', sessionId)
            .order('turn_index', { ascending: false })
            .limit(1)
            .maybeSingle();
          if (lastTurn?.follow_up_question) {
            question = lastTurn.follow_up_question;
          }
        }
      } else {
        const { data: created, error: createError } = await supabase
          .from('practice_sessions')
          .insert({
            user_id: userId,
            competency_id: competency.id,
            competency_name: competency.name,
            status: 'active',
            max_turns: maxTurns,
            source_document_id: sourceDocument?.id ?? null,
          })
          .select('id')
          .maybeSingle();

        if (createError || !created) {
          console.error('[session-create]', createError?.message);
          return { ok: false, error: '세션을 만들지 못했습니다.', usage: usageBefore };
        }
        sessionId = created.id;
        turnIndex = 1;
        question = questionOverride || pickRandomQuestion(competency);
      }
    }

    const result = await generateInterviewFeedback({
      userId,
      competencyName: competency.name,
      question,
      answer,
      candidateContext: await buildCandidateContext(documentId),
    });

    let turnId: string | null = null;
    const canContinue = turnIndex < maxTurns;

    if (isSupabaseConfigured() && userId !== 'dev-anonymous' && sessionId) {
      const supabase = await createClient();
      const { data, error } = await supabase
        .from('practice_turns')
        .insert({
          user_id: userId,
          competency_id: competency.id,
          competency_name: competency.name,
          question,
          answer,
          feedback_summary: result.data.summary,
          feedback_strengths: result.data.strengths,
          feedback_improvements: result.data.improvements,
          follow_up_question: result.data.followUpQuestion,
          model: result.usage.model,
          session_id: sessionId,
          turn_index: turnIndex,
          score_total: result.data.score.total,
          score_details: result.data.score,
          blind_risks: result.data.blindRisks,
          revised_answer: result.data.revisedAnswer,
        })
        .select('id')
        .maybeSingle();

      if (error) {
        console.error('[practice-turn]', error.message);
      } else {
        turnId = data?.id ?? null;
      }

      if (!canContinue) {
        await supabase
          .from('practice_sessions')
          .update({ status: 'completed', updated_at: new Date().toISOString() })
          .eq('id', sessionId)
          .eq('user_id', userId);
      } else {
        await supabase
          .from('practice_sessions')
          .update({ updated_at: new Date().toISOString() })
          .eq('id', sessionId)
          .eq('user_id', userId);
      }
    }

    const usage = await getUsageSnapshot(userId);
    return {
      ok: true,
      feedback: result.data,
      model: result.usage.model,
      usage,
      turnId,
      sessionId,
      turnIndex,
      maxTurns,
      canContinue,
      nextQuestion: canContinue ? result.data.followUpQuestion : null,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown';
    console.error('[practice]', message);

    const usage = await getUsageSnapshot(userId);
    if (!usage.allowed) {
      return { ok: false, error: usage.blockReason ?? message, usage };
    }

    return {
      ok: false,
      error:
        message.includes('한도') || message.includes('사용량')
          ? message
          : '피드백을 만들지 못했습니다. API 키(.env)와 일·월 한도 설정을 확인해 주세요. ' +
            `(설정 한도: 일 ${usageLimits.daily} / 월 ${usageLimits.monthly})`,
      usage,
    };
  }
}
