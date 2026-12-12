import { createClient, getSessionUser } from '@/lib/supabase/server';
import type {
  DiscussionSessionRow,
  DiscussionTurnRow,
} from '@/types/database';

const SESSION_COLUMNS =
  'id, user_id, source_document_id, category, topic, status, max_user_turns, created_at, updated_at';
const TURN_COLUMNS =
  'id, session_id, user_id, sequence, role, content, analysis_summary, strengths, improvements, question_type, created_at';

export async function listOwnDiscussionSessions(): Promise<DiscussionSessionRow[]> {
  const user = await getSessionUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('discussion_sessions')
    .select(SESSION_COLUMNS)
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(30);
  if (error) {
    console.error('[discussions]', error.message);
    return [];
  }
  return data ?? [];
}

export async function getOwnDiscussion(id: string): Promise<{
  session: DiscussionSessionRow;
  turns: DiscussionTurnRow[];
} | null> {
  const user = await getSessionUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from('discussion_sessions')
    .select(SESSION_COLUMNS)
    .eq('id', id)
    .eq('user_id', user.id)
    .maybeSingle();
  if (error || !session) return null;

  const { data: turns, error: turnError } = await supabase
    .from('discussion_turns')
    .select(TURN_COLUMNS)
    .eq('session_id', id)
    .eq('user_id', user.id)
    .order('sequence', { ascending: true });
  if (turnError) console.error('[discussion-turns]', turnError.message);

  return { session, turns: turns ?? [] };
}

