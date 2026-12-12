import { isSupabaseConfigured } from '@/config/publicEnv';
import { createClient } from '@/lib/supabase/server';
import type { PracticeSessionRow, PracticeTurnRow } from '@/types/database';

const TURN_COLUMNS =
  'id, user_id, competency_id, competency_name, question, answer, feedback_summary, feedback_strengths, feedback_improvements, follow_up_question, model, created_at, session_id, turn_index, score_total, score_details, blind_risks, revised_answer';

export async function listOwnPracticeTurns(limit = 30): Promise<PracticeTurnRow[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return [];
  }

  const { data, error } = await supabase
    .from('practice_turns')
    .select(TURN_COLUMNS)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('[practice-turns]', error.message);
    return [];
  }

  return data ?? [];
}

export async function getOwnPracticeTurn(id: string): Promise<PracticeTurnRow | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  const { data, error } = await supabase
    .from('practice_turns')
    .select(TURN_COLUMNS)
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[practice-turn]', error.message);
    return null;
  }

  return data;
}

export async function getOwnSessionWithTurns(sessionId: string): Promise<{
  session: PracticeSessionRow;
  turns: PracticeTurnRow[];
} | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return null;
  }

  const { data: session, error: sessionError } = await supabase
    .from('practice_sessions')
    .select('id, user_id, competency_id, competency_name, status, max_turns, created_at, updated_at, source_document_id')
    .eq('id', sessionId)
    .eq('user_id', user.id)
    .maybeSingle();

  if (sessionError || !session) {
    if (sessionError) {
      console.error('[practice-session]', sessionError.message);
    }
    return null;
  }

  const { data: turns, error: turnsError } = await supabase
    .from('practice_turns')
    .select(TURN_COLUMNS)
    .eq('session_id', sessionId)
    .eq('user_id', user.id)
    .order('turn_index', { ascending: true });

  if (turnsError) {
    console.error('[practice-session-turns]', turnsError.message);
    return { session, turns: [] };
  }

  return { session, turns: turns ?? [] };
}
