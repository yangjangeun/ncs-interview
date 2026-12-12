/**
 * 무료 운영 한도.
 * 숫자는 코드에 박지 말고 환경변수로만 조정합니다.
 */
function readPositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    return fallback;
  }
  return Math.floor(n);
}

export const usageLimits = {
  daily: readPositiveInt(process.env.USAGE_DAILY_LIMIT, 20),
  monthly: readPositiveInt(process.env.USAGE_MONTHLY_LIMIT, 200),
  /** 한 세션에서 이어 받을 수 있는 최대 턴 수 */
  sessionMaxTurns: readPositiveInt(process.env.SESSION_MAX_TURNS, 3),
  discussionMaxTurns: readPositiveInt(process.env.DISCUSSION_MAX_TURNS, 8),
  interviewMaxQuestions: readPositiveInt(process.env.INTERVIEW_MAX_QUESTIONS, 7),
  interviewMaxFollowUps: readPositiveInt(process.env.INTERVIEW_MAX_FOLLOW_UPS, 1),
  interviewPrepSeconds: readPositiveInt(process.env.INTERVIEW_PREP_SECONDS, 30),
  interviewAnswerSeconds: readPositiveInt(process.env.INTERVIEW_ANSWER_SECONDS, 90),
  uploadMaxMb: readPositiveInt(process.env.UPLOAD_MAX_MB, 8),
  documentMaxChars: readPositiveInt(process.env.DOCUMENT_MAX_CHARS, 60_000),
} as const;
