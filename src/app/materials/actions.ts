'use server';

import { redirect } from 'next/navigation';

import { usageLimits } from '@/config/limits';
import { analyzeSourceDocument } from '@/lib/llm';
import { extractDocumentText } from '@/lib/documents';
import { createClient, getSessionUser } from '@/lib/supabase/server';
import type { SourceDocumentKind } from '@/types/database';

export type MaterialFormState = { error: string };

const ALLOWED_KINDS: SourceDocumentKind[] = [
  'resume',
  'cover_letter',
  'job_posting',
  'article',
  'bill',
  'other',
];

function clean(value: FormDataEntryValue | null, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

export async function uploadMaterial(
  _previous: MaterialFormState,
  formData: FormData,
): Promise<MaterialFormState> {
  const user = await getSessionUser();
  if (!user) return { error: '로그인이 필요합니다.' };

  const kindValue = clean(formData.get('kind'), 30) as SourceDocumentKind;
  const kind = ALLOWED_KINDS.includes(kindValue) ? kindValue : 'other';
  const title = clean(formData.get('title'), 120);
  const organization = clean(formData.get('organization'), 120);
  const targetRole = clean(formData.get('targetRole'), 120);
  const pastedText = clean(formData.get('pastedText'), usageLimits.documentMaxChars);
  const file = formData.get('file');

  if (!title) return { error: '자료 제목을 입력해 주세요.' };

  let extractedText = pastedText;
  let originalName: string | null = null;
  let storagePath: string | null = null;
  let mimeType: string | null = null;
  let savedId = '';

  try {
    if (file instanceof File && file.size > 0) {
      if (file.size > usageLimits.uploadMaxMb * 1024 * 1024) {
        return {
          error: `파일은 ${usageLimits.uploadMaxMb}MB 이하만 올릴 수 있습니다.`,
        };
      }
      extractedText = await extractDocumentText(file);
      originalName = file.name.slice(0, 180);
      mimeType = file.type || 'application/octet-stream';

      const extension = file.name.split('.').pop()?.toLowerCase() || 'bin';
      storagePath = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const supabase = await createClient();
      const { error: storageError } = await supabase.storage
        .from('source-documents')
        .upload(storagePath, file, {
          contentType: mimeType,
          upsert: false,
        });
      if (storageError) {
        console.error('[material-storage]', storageError.message);
        return {
          error:
            '원본 파일을 저장하지 못했습니다. 006_source_documents.sql 실행 여부를 확인해 주세요.',
        };
      }
    }

    if (!extractedText) {
      return { error: '파일을 선택하거나 자료 내용을 붙여 넣어 주세요.' };
    }

    let analysis: Awaited<ReturnType<typeof analyzeSourceDocument>>['data'] | null =
      null;
    try {
      const result = await analyzeSourceDocument({
        userId: user.id,
        kind,
        title,
        organization,
        targetRole,
        text: extractedText.slice(0, usageLimits.documentMaxChars),
      });
      analysis = result.data;
    } catch (error) {
      console.error(
        '[material-analysis]',
        error instanceof Error ? error.message : 'unknown',
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('source_documents')
      .insert({
        user_id: user.id,
        kind,
        title,
        organization: organization || null,
        target_role: targetRole || null,
        original_name: originalName,
        storage_path: storagePath,
        mime_type: mimeType,
        extracted_text: extractedText,
        summary: analysis?.summary ?? null,
        interview_question: analysis?.interviewQuestion ?? null,
        debate_topic: analysis?.debateTopic ?? null,
        pro_arguments: analysis?.proArguments ?? [],
        con_arguments: analysis?.conArguments ?? [],
      })
      .select('id')
      .single();

    if (error || !data) {
      console.error('[material-insert]', error?.message);
      if (storagePath) {
        await supabase.storage.from('source-documents').remove([storagePath]);
      }
      return {
        error:
          '자료를 저장하지 못했습니다. 006_source_documents.sql을 실행했는지 확인해 주세요.',
      };
    }

    savedId = data.id;
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : '자료 처리에 실패했습니다.',
    };
  }

  redirect(`/materials/${savedId}`);
}

