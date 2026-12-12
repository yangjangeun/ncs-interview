/**
 * LLM과 무관하게 같은 답변이면 항상 같은 값이 나오는 객관 지표.
 * 서버 저장과 화면 실시간 표시에 함께 씁니다.
 */
export type AnswerMetrics = {
  chars: number;
  durationSeconds: number | null;
  charsPerMinute: number | null;
  fillerCount: number;
  sentenceCount: number;
  hasNumbers: boolean;
};

export type BlindFlag = {
  label: string;
  term: string;
  snippet: string;
};

const FILLER_TOKENS = new Set([
  '음',
  '음..',
  '음...',
  '어',
  '어..',
  '어...',
  '그',
  '저',
  '뭐',
  '약간',
  '좀',
  '이제',
  '그러니까',
  '막',
]);

/** 한국어 발화 기준 권장 속도(공백 제외 글자/분) */
export const RECOMMENDED_CPM = { min: 250, max: 380 };
/** 권장 답변 길이(초) */
export const RECOMMENDED_SECONDS = { min: 45, max: 100 };

/** 말 속도는 음성으로 답했을 때만 의미가 있으므로 spoken이 false면 계산하지 않습니다. */
export function computeAnswerMetrics(
  answer: string,
  durationSeconds: number | null,
  spoken = true,
): AnswerMetrics {
  const trimmed = answer.trim();
  const chars = trimmed.replace(/\s/g, '').length;
  const tokens = trimmed.split(/[\s,.!?·…]+/).filter(Boolean);
  const fillerCount = tokens.filter((token) => FILLER_TOKENS.has(token)).length;
  const sentenceCount = trimmed
    .split(/[.!?。]|(?:다|요|죠)\s/)
    .map((part) => part.trim())
    .filter((part) => part.length > 3).length;
  const validDuration =
    durationSeconds && durationSeconds > 0 ? Math.round(durationSeconds) : null;

  return {
    chars,
    durationSeconds: validDuration,
    charsPerMinute:
      spoken && validDuration ? Math.round((chars / validDuration) * 60) : null,
    fillerCount,
    sentenceCount,
    hasNumbers: /\d/.test(trimmed),
  };
}

const BLIND_PATTERNS: Array<{ label: string; pattern: RegExp }> = [
  { label: '학교명 언급', pattern: /[가-힣A-Za-z]+(대학교|대학원|고등학교|여고|여대)/ },
  { label: '출신 지역 언급', pattern: /(고향|출신 지역|에서 태어나|에서 자랐)/ },
  {
    label: '가족관계 언급',
    pattern: /(아버지|어머니|부모님|아빠|엄마|누나|오빠|언니|남동생|여동생|배우자|남편|아내|자녀)/,
  },
  { label: '나이 언급', pattern: /(\d{2}\s?살|\d{2}세|제 나이)/ },
  { label: '성별 언급', pattern: /(남자로서|여자로서|남성으로서|여성으로서)/ },
];

export function detectBlindFlags(answer: string): BlindFlag[] {
  const flags: BlindFlag[] = [];
  for (const { label, pattern } of BLIND_PATTERNS) {
    const match = answer.match(pattern);
    if (match?.index !== undefined) {
      const start = Math.max(0, match.index - 8);
      flags.push({
        label,
        term: match[0],
        snippet: answer.slice(start, match.index + match[0].length + 8).trim(),
      });
    }
  }
  return flags;
}
