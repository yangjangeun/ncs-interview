import { resolveActorId, usesMemoryStore } from '@/lib/guest';
import { guestStore } from '@/lib/guestStore';
import { createClient } from '@/lib/supabase/server';
import type {
  DiscussionSessionRow,
  DiscussionTurnRow,
} from '@/types/database';

const SESSION_COLUMNS =
  'id, user_id, source_document_id, category, topic, status, max_user_turns, created_at, updated_at';
const TURN_COLUMNS =
  'id, session_id, user_id, sequence, role, content, analysis_summary, strengths, improvements, question_type, created_at';

export async function listOwnDiscussionSessions(): Promise<DiscussionSessionRow[]> {
  const actorId = await resolveActorId();
  if (usesMemoryStore(actorId)) {
    return [...guestStore().discussionSessions.values()]
      .filter((session) => session.user_id === actorId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, 30);
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('discussion_sessions')
    .select(SESSION_COLUMNS)
    .eq('user_id', actorId)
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
  const actorId = await resolveActorId();
  if (usesMemoryStore(actorId)) {
    const session = guestStore().discussionSessions.get(id);
    if (!session || session.user_id !== actorId) return null;
    const turns = [...(guestStore().discussionTurns.get(id) ?? [])].sort(
      (a, b) => a.sequence - b.sequence,
    );
    return { session, turns };
  }

  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from('discussion_sessions')
    .select(SESSION_COLUMNS)
    .eq('id', id)
    .eq('user_id', actorId)
    .maybeSingle();
  if (error || !session) return null;

  const { data: turns, error: turnError } = await supabase
    .from('discussion_turns')
    .select(TURN_COLUMNS)
    .eq('session_id', id)
    .eq('user_id', actorId)
    .order('sequence', { ascending: true });
  if (turnError) console.error('[discussion-turns]', turnError.message);

  return { session, turns: turns ?? [] };
}

export async function createDiscussionSession(input: {
  sourceDocumentId: string | null;
  category: string;
  topic: string;
  maxUserTurns: number;
}): Promise<string | null> {
  const actorId = await resolveActorId();
  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  if (usesMemoryStore(actorId)) {
    guestStore().discussionSessions.set(id, {
      id,
      user_id: actorId,
      source_document_id: input.sourceDocumentId,
      category: input.category,
      topic: input.topic,
      status: 'active',
      max_user_turns: input.maxUserTurns,
      created_at: now,
      updated_at: now,
    });
    guestStore().discussionTurns.set(id, []);
    return id;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('discussion_sessions')
    .insert({
      user_id: actorId,
      source_document_id: input.sourceDocumentId,
      category: input.category,
      topic: input.topic,
      max_user_turns: input.maxUserTurns,
    })
    .select('id')
    .single();
  if (error || !data) {
    console.error('[discussion-create]', error?.message);
    return null;
  }
  return data.id;
}

export async function appendDiscussionTurns(
  sessionId: string,
  turns: Array<Omit<DiscussionTurnRow, 'id' | 'created_at'> & { id?: string; created_at?: string }>,
  completed: boolean,
): Promise<boolean> {
  const actorId = await resolveActorId();
  const now = new Date().toISOString();

  if (usesMemoryStore(actorId)) {
    const session = guestStore().discussionSessions.get(sessionId);
    if (!session || session.user_id !== actorId) return false;
    const list = guestStore().discussionTurns.get(sessionId) ?? [];
    for (const turn of turns) {
      list.push({
        ...turn,
        id: turn.id ?? crypto.randomUUID(),
        created_at: turn.created_at ?? now,
      });
    }
    guestStore().discussionTurns.set(sessionId, list);
    guestStore().discussionSessions.set(sessionId, {
      ...session,
      status: completed ? 'completed' : 'active',
      updated_at: now,
    });
    return true;
  }

  const supabase = await createClient();
  const { error } = await supabase.from('discussion_turns').insert(
    turns.map((turn) => ({
      session_id: sessionId,
      user_id: actorId,
      sequence: turn.sequence,
      role: turn.role,
      content: turn.content,
      analysis_summary: turn.analysis_summary,
      strengths: turn.strengths,
      improvements: turn.improvements,
      question_type: turn.question_type,
    })),
  );
  if (error) {
    console.error('[discussion-save]', error.message);
    return false;
  }
  await supabase
    .from('discussion_sessions')
    .update({
      status: completed ? 'completed' : 'active',
      updated_at: now,
    })
    .eq('id', sessionId)
    .eq('user_id', actorId);
  return true;
}
