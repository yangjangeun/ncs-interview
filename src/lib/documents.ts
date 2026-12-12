import mammoth from 'mammoth';
import { extractText } from 'unpdf';

import { usageLimits } from '@/config/limits';
import { isSupabaseConfigured } from '@/config/publicEnv';
import { createClient } from '@/lib/supabase/server';
import type {
  DebateTurnRow,
  PracticeTurnRow,
  SourceDocumentRow,
} from '@/types/database';

const DOCUMENT_COLUMNS =
  'id, user_id, kind, title, organization, target_role, original_name, storage_path, mime_type, extracted_text, summary, interview_question, debate_topic, pro_arguments, con_arguments, created_at';

export async function extractDocumentText(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  const bytes = await file.arrayBuffer();
  let text = '';

  if (extension === 'pdf' || file.type === 'application/pdf') {
    const result = await extractText(new Uint8Array(bytes), { mergePages: true });
    text = result.text;
  } else if (
    extension === 'docx' ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    const result = await mammoth.extractRawText({ arrayBuffer: bytes });
    text = result.value;
  } else if (
    extension === 'txt' ||
    extension === 'md' ||
    file.type.startsWith('text/')
  ) {
    text = new TextDecoder('utf-8').decode(bytes);
  } else {
    throw new Error('PDF, DOCX, TXT, MD 파일만 지원합니다.');
  }

  const normalized = text.replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    throw new Error(
      '파일에서 글자를 읽지 못했습니다. 스캔 이미지 PDF라면 텍스트를 직접 붙여 넣어 주세요.',
    );
  }
  return normalized.slice(0, usageLimits.documentMaxChars);
}

export async function listOwnDocuments(): Promise<SourceDocumentRow[]> {
  if (!isSupabaseConfigured()) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('source_documents')
    .select(DOCUMENT_COLUMNS)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('[documents]', error.message);
    return [];
  }
  return data ?? [];
}

export async function getOwnDocument(id: string): Promise<SourceDocumentRow | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('source_documents')
    .select(DOCUMENT_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('[document]', error.message);
    return null;
  }
  return data;
}

export async function listOwnRelatedDocuments(
  document: SourceDocumentRow,
): Promise<SourceDocumentRow[]> {
  if (!document.organization) return [document];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('source_documents')
    .select(DOCUMENT_COLUMNS)
    .eq('organization', document.organization)
    .order('created_at', { ascending: true })
    .limit(10);

  if (error) {
    console.error('[related-documents]', error.message);
    return [document];
  }
  return data?.length ? data : [document];
}

export async function getMaterialReport(documentId: string): Promise<{
  document: SourceDocumentRow;
  debates: DebateTurnRow[];
  interviews: PracticeTurnRow[];
} | null> {
  const document = await getOwnDocument(documentId);
  if (!document) return null;

  const supabase = await createClient();
  const [debatesResult, sessionsResult] = await Promise.all([
    supabase
      .from('debate_turns')
      .select(
        'id, user_id, source_document_id, topic, stance, argument, feedback_summary, strengths, improvements, counter_argument, created_at',
      )
      .eq('source_document_id', documentId)
      .order('created_at', { ascending: true }),
    supabase
      .from('practice_sessions')
      .select('id')
      .eq('source_document_id', documentId),
  ]);

  const sessionIds = (sessionsResult.data ?? []).map((item) => item.id);
  let interviews: PracticeTurnRow[] = [];
  if (sessionIds.length > 0) {
    const result = await supabase
      .from('practice_turns')
      .select(
        'id, user_id, competency_id, competency_name, question, answer, feedback_summary, feedback_strengths, feedback_improvements, follow_up_question, model, created_at, session_id, turn_index, score_total, score_details, blind_risks, revised_answer',
      )
      .in('session_id', sessionIds)
      .order('created_at', { ascending: true });
    if (result.error) console.error('[report-interviews]', result.error.message);
    interviews = result.data ?? [];
  }

  if (debatesResult.error) {
    console.error('[report-debates]', debatesResult.error.message);
  }
  if (sessionsResult.error) {
    console.error('[report-sessions]', sessionsResult.error.message);
  }

  return {
    document,
    debates: debatesResult.data ?? [],
    interviews,
  };
}

