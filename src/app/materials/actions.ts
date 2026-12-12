'use server';

import { redirect } from 'next/navigation';

import { usageLimits } from '@/config/limits';
import { isSupabaseConfigured } from '@/config/publicEnv';
import {
  extractDocumentText,
  saveOwnDocument,
} from '@/lib/documents';
import { resolveActorId, usesMemoryStore } from '@/lib/guest';
import { analyzeSourceDocument } from '@/lib/llm';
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
  const actorId = await resolveActorId();
  const user = await getSessionUser();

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

      // 로그인 + Storage가 있을 때만 원본 파일을 보관합니다. 게스트는 텍스트만 저장합니다.
      if (user && isSupabaseConfigured() && !usesMemoryStore(actorId)) {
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
          storagePath = null;
        }
      }
    }

    if (!extractedText) {
      return { error: '파일을 선택하거나 자료 내용을 붙여 넣어 주세요.' };
    }

    let analysis: Awaited<ReturnType<typeof analyzeSourceDocument>>['data'] | null =
      null;
    try {
      const result = await analyzeSourceDocument({
        userId: actorId,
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

    const id = await saveOwnDocument({
      kind,
      title,
      organization: organization || null,
      targetRole: targetRole || null,
      originalName,
      storagePath,
      mimeType,
      extractedText,
      summary: analysis?.summary ?? null,
      interviewQuestion: analysis?.interviewQuestion ?? null,
      debateTopic: analysis?.debateTopic ?? null,
      proArguments: analysis?.proArguments ?? [],
      conArguments: analysis?.conArguments ?? [],
    });

    if (!id) {
      return { error: '자료를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
    }
    savedId = id;
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : '자료 처리에 실패했습니다.',
    };
  }

  redirect(`/materials/${savedId}`);
}
