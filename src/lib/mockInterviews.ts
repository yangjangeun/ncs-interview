import { isSupabaseConfigured } from '@/config/publicEnv';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import type {
  Database,
  InterviewAnswerRow,
  InterviewSessionRow,
} from '@/types/database';

type SessionInsert = Database['public']['Tables']['interview_sessions']['Insert'];
type AnswerInsert = Database['public']['Tables']['interview_answers']['Insert'];

export const DEV_USER_ID = 'dev-anonymous';

const SESSION_COLUMNS =
  'id, user_id, source_document_id, organization, target_role, interview_type, interviewer_style, mode, question_plan, planned_count, max_follow_ups, prep_seconds, answer_seconds, status, created_at, updated_at, completed_at';
const ANSWER_COLUMNS =
  'id, session_id, user_id, sequence, question_index, kind, retry_of, question, answer, duration_seconds, metrics, score_total, scores, rationales, summary, strengths, improvements, blind_risks, revised_answer, model_answer_points, follow_up_question, created_at';

/**
 * Supabase 미설정 개발 환경 전용 메모리 저장소.
 * 서버 재시작 시 사라지며, 설정 후에는 사용하지 않습니다.
 */
type DevStore = {
  sessions: Map<string, InterviewSessionRow>;
  answers: Map<string, InterviewAnswerRow[]>;
};

function devStore(): DevStore {
  const holder = globalThis as typeof globalThis & { __ncsInterviewDevStore?: DevStore };
  holder.__ncsInterviewDevStore ??= { sessions: new Map(), answers: new Map() };
  return holder.__ncsInterviewDevStore;
}

export async function resolveInterviewUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) return DEV_USER_ID;
  const user = await getSessionUser();
  return user?.id ?? null;
}

export async function createInterviewSession(input: SessionInsert): Promise<string | null> {
  if (!isSupabaseConfigured()) {
    const now = new Date().toISOString();
    const id = crypto.randomUUID();
    devStore().sessions.set(id, {
      id,
      user_id: input.user_id,
      source_document_id: input.source_document_id ?? null,
      organization: input.organization,
      target_role: input.target_role,
      interview_type: input.interview_type,
      interviewer_style: input.interviewer_style,
      mode: input.mode,
      question_plan: input.question_plan,
      planned_count: input.planned_count,
      max_follow_ups: input.max_follow_ups ?? 1,
      prep_seconds: input.prep_seconds ?? 30,
      answer_seconds: input.answer_seconds ?? 90,
      status: 'active',
      created_at: now,
      updated_at: now,
      completed_at: null,
    });
    devStore().answers.set(id, []);
    return id;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('interview_sessions')
    .insert(input)
    .select('id')
    .maybeSingle();
  if (error || !data) {
    console.error('[interview-session-create]', error?.message);
    return null;
  }
  return data.id;
}

export async function getOwnInterview(id: string): Promise<{
  session: InterviewSessionRow;
  answers: InterviewAnswerRow[];
} | null> {
  const userId = await resolveInterviewUserId();
  if (!userId) return null;

  if (!isSupabaseConfigured()) {
    const session = devStore().sessions.get(id);
    if (!session) return null;
    return { session, answers: [...(devStore().answers.get(id) ?? [])] };
  }

  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from('interview_sessions')
    .select(SESSION_COLUMNS)
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !session) return null;

  const { data: answers, error: answerError } = await supabase
    .from('interview_answers')
    .select(ANSWER_COLUMNS)
    .eq('session_id', id)
    .eq('user_id', userId)
    .order('sequence', { ascending: true });
  if (answerError) console.error('[interview-answers]', answerError.message);

  return { session, answers: answers ?? [] };
}

export type InterviewSessionSummary = InterviewSessionRow & {
  averageScore: number | null;
  answerCount: number;
};

export async function listOwnInterviewSessions(limit = 20): Promise<InterviewSessionSummary[]> {
  const userId = await resolveInterviewUserId();
  if (!userId) return [];

  let sessions: InterviewSessionRow[] = [];
  let answers: Array<Pick<InterviewAnswerRow, 'session_id' | 'kind' | 'score_total'>> = [];

  if (!isSupabaseConfigured()) {
    sessions = [...devStore().sessions.values()]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
    answers = sessions.flatMap((session) => devStore().answers.get(session.id) ?? []);
  } else {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('interview_sessions')
      .select(SESSION_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);
    if (error) {
      console.error('[interview-sessions]', error.message);
      return [];
    }
    sessions = data ?? [];
    if (sessions.length > 0) {
      const { data: answerRows, error: answerError } = await supabase
        .from('interview_answers')
        .select('session_id, kind, score_total')
        .eq('user_id', userId)
        .in(
          'session_id',
          sessions.map((session) => session.id),
        );
      if (answerError) console.error('[interview-answer-scores]', answerError.message);
      answers = answerRows ?? [];
    }
  }

  return sessions.map((session) => {
    const scored = answers.filter(
      (answer) => answer.session_id === session.id && answer.kind !== 'retry',
    );
    return {
      ...session,
      answerCount: scored.length,
      averageScore: average(scored.map((answer) => answer.score_total)),
    };
  });
}

export async function insertInterviewAnswer(input: AnswerInsert): Promise<InterviewAnswerRow | null> {
  if (!isSupabaseConfigured()) {
    const row: InterviewAnswerRow = {
      ...input,
      id: input.id ?? crypto.randomUUID(),
      created_at: input.created_at ?? new Date().toISOString(),
    };
    const list = devStore().answers.get(input.session_id) ?? [];
    list.push(row);
    devStore().answers.set(input.session_id, list);
    return row;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('interview_answers')
    .insert(input)
    .select(ANSWER_COLUMNS)
    .maybeSingle();
  if (error || !data) {
    console.error('[interview-answer-insert]', error?.message);
    return null;
  }
  return data;
}

export async function touchInterviewSession(
  session: InterviewSessionRow,
  completed: boolean,
): Promise<void> {
  const now = new Date().toISOString();
  const patch = completed
    ? { status: 'completed' as const, updated_at: now, completed_at: now }
    : { updated_at: now };

  if (!isSupabaseConfigured()) {
    const current = devStore().sessions.get(session.id);
    if (current) devStore().sessions.set(session.id, { ...current, ...patch });
    return;
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('interview_sessions')
    .update(patch)
    .eq('id', session.id)
    .eq('user_id', session.user_id);
  if (error) console.error('[interview-session-update]', error.message);
}

export type InterviewStep = {
  kind: 'main' | 'follow_up';
  questionIndex: number;
  question: string;
};

/** 저장된 답변만으로 다음 질문을 결정합니다. 재도전 답변은 흐름에 영향을 주지 않습니다. */
export function computeNextStep(
  session: Pick<InterviewSessionRow, 'question_plan' | 'max_follow_ups'>,
  answers: Array<Pick<InterviewAnswerRow, 'kind' | 'question_index' | 'follow_up_question' | 'sequence'>>,
): InterviewStep | null {
  const flow = answers
    .filter((answer) => answer.kind !== 'retry')
    .sort((a, b) => a.sequence - b.sequence);
  const plan = session.question_plan;

  if (flow.length === 0) {
    return plan[0] ? { kind: 'main', questionIndex: 0, question: plan[0].question } : null;
  }

  const last = flow[flow.length - 1];
  const followUpsAsked = flow.filter(
    (answer) => answer.kind === 'follow_up' && answer.question_index === last.question_index,
  ).length;
  if (last.follow_up_question && followUpsAsked < session.max_follow_ups) {
    return {
      kind: 'follow_up',
      questionIndex: last.question_index,
      question: last.follow_up_question,
    };
  }

  const nextIndex = last.question_index + 1;
  const next = plan[nextIndex];
  return next ? { kind: 'main', questionIndex: nextIndex, question: next.question } : null;
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}
