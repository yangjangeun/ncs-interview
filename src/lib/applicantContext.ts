import { usageLimits } from '@/config/limits';
import { SAMPLE_CANDIDATE } from '@/data/sampleCandidate';
import { getOwnDocument, listOwnRelatedDocuments } from '@/lib/documents';
import { getOwnProfile } from '@/lib/supabase/server';

/** 프로필(없으면 가상 샘플)과 같은 기관으로 올린 자료를 묶어 LLM 맥락으로 만듭니다. */
export async function buildCandidateContext(
  documentId?: string | null,
  maxChars: number = usageLimits.documentMaxChars,
): Promise<string> {
  const profile = await getOwnProfile();
  const profileContext =
    profile?.target_org && profile?.target_role
      ? [
          profile.display_name || '연습 지원자',
          profile.target_org,
          profile.target_role,
          profile.experience_summary || '',
          profile.motivation || '',
        ]
          .filter(Boolean)
          .join('\n')
      : [
          SAMPLE_CANDIDATE.displayName,
          SAMPLE_CANDIDATE.targetOrg,
          SAMPLE_CANDIDATE.targetRole,
          SAMPLE_CANDIDATE.experienceSummary,
          SAMPLE_CANDIDATE.motivation,
        ].join('\n');

  if (!documentId) return profileContext;
  const document = await getOwnDocument(documentId);
  if (!document) return profileContext;

  const related = await listOwnRelatedDocuments(document);
  const perDocumentChars = Math.max(1_000, Math.floor(maxChars / Math.max(1, related.length)));
  const materials = related
    .map(
      (item) => `[업로드 자료: ${item.title} / ${item.kind}]
기관: ${item.organization ?? '미입력'}
직무: ${item.target_role ?? '미입력'}
${item.extracted_text.slice(0, perDocumentChars)}`,
    )
    .join('\n\n');

  return `${profileContext}

${materials}`;
}
