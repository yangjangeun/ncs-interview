'use server';

import { redirect } from 'next/navigation';

import { usageLimits } from '@/config/limits';
import {
  INTERVIEW_TYPES,
  INTERVIEWER_STYLES,
  interviewerStyle,
  type InterviewMode,
} from '@/data/interviewModes';
import { rubricPromptBlock } from '@/data/interviewRubric';
import { buildCandidateContext } from '@/lib/applicantContext';
import { getOwnDocument, saveOwnDocument } from '@/lib/documents';
import { computeAnswerMetrics, detectBlindFlags, RECOMMENDED_CPM } from '@/lib/interviewMetrics';
import { evaluateMockAnswer, generateInterviewPlan } from '@/lib/llm';
import {
  computeNextStep,
  createInterviewSession,
  getOwnInterview,
  insertInterviewAnswer,
  resolveInterviewUserId,
  touchInterviewSession,
  type InterviewStep,
} from '@/lib/mockInterviews';
import { getUsageSnapshot, type UsageSnapshot } from '@/lib/usage';
import type { InterviewAnswerRow } from '@/types/database';

export type StartInterviewState = { error: string };

export type InterviewAnswerResult =
  | {
      ok: true;
      answer: InterviewAnswerRow;
      nextStep: InterviewStep | null;
      completed: boolean;
      usage: UsageSnapshot;
    }
  | { ok: false; error: string; usage?: UsageSnapshot };

const QUESTION_COUNTS = [3, 5, 7, 10];

function clip(value: FormDataEntryValue | null, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

function friendlyError(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('한도') || message.includes('API 키')) return message;
  return fallback;
}

export async function startInterview(
  _previous: StartInterviewState,
  formData: FormData,
): Promise<StartInterviewState> {
  const userId = await resolveInterviewUserId();
  if (!userId) return { error: '세션을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.' };

  let documentId = clip(formData.get('documentId'), 60) || null;
  const pastedResume = clip(formData.get('pastedResume'), 12_000);
  if (!documentId && pastedResume) {
    documentId = await saveOwnDocument({
      kind: 'cover_letter',
      title: '면접용 자소서·경험 메모',
      organization: clip(formData.get('organization'), 80) || null,
      targetRole: clip(formData.get('targetRole'), 80) || null,
      originalName: null,
      storagePath: null,
      mimeType: 'text/plain',
      extractedText: pastedResume,
      summary: null,
      interviewQuestion: null,
      debateTopic: null,
      proArguments: [],
      conArguments: [],
    });
  }
  const document = documentId ? await getOwnDocument(documentId) : null;
  const organization = clip(formData.get('organization'), 80) || document?.organization || '';
  const targetRole = clip(formData.get('targetRole'), 80) || document?.target_role || '';
  const type =
    INTERVIEW_TYPES.find((item) => item.id === formData.get('interviewType')) ??
    INTERVIEW_TYPES[INTERVIEW_TYPES.length - 1];
  const style =
    INTERVIEWER_STYLES.find((item) => item.id === formData.get('interviewerStyle')) ??
    INTERVIEWER_STYLES[0];
  const mode: InterviewMode = formData.get('mode') === 'practice' ? 'practice' : 'real';
  const requestedCount = Number(formData.get('count'));
  const count = Math.min(
    usageLimits.interviewMaxQuestions,
    QUESTION_COUNTS.includes(requestedCount) ? requestedCount : 5,
  );

  if (!organization || !targetRole) {
    return { error: '지원 기관과 직무를 입력해 주세요.' };
  }

  const usage = await getUsageSnapshot(userId);
  const minimumCalls = 1 + count;
  if (!usage.allowed || usage.dailyRemaining < minimumCalls) {
    return {
      error: `오늘 남은 분석 횟수(${usage.dailyRemaining}회)로는 ${count}문항 면접을 끝까지 진행하기 어렵습니다. 문항 수를 줄이거나 내일 다시 시도해 주세요.`,
    };
  }

  let sessionId: string | null = null;
  try {
    const candidateContext = await buildCandidateContext(document?.id, 20_000);
    const plan = await generateInterviewPlan({
      userId,
      organization,
      targetRole,
      typeGuide: type.promptGuide,
      interviewerGuide: style.promptGuide,
      count,
      candidateContext,
    });

    sessionId = await createInterviewSession({
      user_id: userId,
      source_document_id: document?.id ?? null,
      organization,
      target_role: targetRole,
      interview_type: type.id,
      interviewer_style: style.id,
      mode,
      question_plan: plan.data.questions,
      planned_count: plan.data.questions.length,
      max_follow_ups: usageLimits.interviewMaxFollowUps,
      prep_seconds: usageLimits.interviewPrepSeconds,
      answer_seconds: usageLimits.interviewAnswerSeconds,
    });
  } catch (error) {
    console.error('[interview-start]', error instanceof Error ? error.message : error);
    return {
      error: friendlyError(error, '면접 문항을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.'),
    };
  }

  if (!sessionId) {
    return { error: '면접 세션을 저장하지 못했습니다. 010_mock_interviews.sql 적용 여부를 확인해 주세요.' };
  }
  redirect(`/interview/${sessionId}`);
}

export async function submitInterviewAnswer(formData: FormData): Promise<InterviewAnswerResult> {
  const userId = await resolveInterviewUserId();
  if (!userId) return { ok: false, error: '세션을 확인하지 못했습니다. 새로고침 후 다시 시도해 주세요.' };

  const sessionId = clip(formData.get('sessionId'), 60);
  const answerText = clip(formData.get('answer'), 3000);
  const retryOfId = clip(formData.get('retryOf'), 60) || null;
  const spoken = formData.get('inputMode') === 'voice';
  const rawDuration = Number(formData.get('durationSeconds'));
  const durationSeconds =
    Number.isFinite(rawDuration) && rawDuration > 0 ? Math.min(Math.round(rawDuration), 1800) : null;

  if (!answerText) return { ok: false, error: '답변을 말하거나 입력해 주세요.' };

  const interview = await getOwnInterview(sessionId);
  if (!interview) return { ok: false, error: '면접 세션을 찾지 못했습니다.' };
  const { session, answers } = interview;

  let kind: InterviewAnswerRow['kind'];
  let questionIndex: number;
  let question: string;
  let allowFollowUp = false;

  if (retryOfId) {
    const original = answers.find((answer) => answer.id === retryOfId);
    if (!original) return { ok: false, error: '다시 답할 질문을 찾지 못했습니다.' };
    kind = 'retry';
    questionIndex = original.question_index;
    question = original.question;
  } else {
    if (session.status === 'completed') {
      return { ok: false, error: '이미 끝난 면접입니다. 리포트에서 다시 답하기를 이용해 주세요.' };
    }
    const step = computeNextStep(session, answers);
    if (!step) return { ok: false, error: '남은 질문이 없습니다.' };
    kind = step.kind;
    questionIndex = step.questionIndex;
    question = step.question;
    const followUpsSoFar = answers.filter(
      (answer) => answer.kind === 'follow_up' && answer.question_index === questionIndex,
    ).length;
    allowFollowUp = followUpsSoFar + (step.kind === 'follow_up' ? 1 : 0) < session.max_follow_ups;
  }

  const usageBefore = await getUsageSnapshot(userId);
  if (!usageBefore.allowed) {
    return {
      ok: false,
      error: usageBefore.blockReason ?? '사용 한도를 초과했습니다.',
      usage: usageBefore,
    };
  }

  const planItem = session.question_plan[questionIndex];
  const metrics = computeAnswerMetrics(answerText, durationSeconds, spoken);
  const localBlindFlags = detectBlindFlags(answerText);
  const metricsSummary = [
    `답변 시간 ${metrics.durationSeconds ?? '측정 안 됨'}초`,
    `공백 제외 ${metrics.chars}자`,
    metrics.charsPerMinute
      ? `분당 ${metrics.charsPerMinute}자(권장 ${RECOMMENDED_CPM.min}~${RECOMMENDED_CPM.max})`
      : '글로 입력한 답변이라 말 속도는 평가하지 않음',
    `군말 ${metrics.fillerCount}회`,
    `수치 포함 ${metrics.hasNumbers ? '예' : '아니오'}`,
  ].join(', ');
  const previousExchanges = answers
    .filter((answer) => answer.kind !== 'retry')
    .slice(-4)
    .map((answer) => `Q: ${answer.question}\nA: ${answer.answer.slice(0, 300)}`)
    .join('\n');

  try {
    const result = await evaluateMockAnswer({
      userId,
      organization: session.organization,
      targetRole: session.target_role,
      interviewerGuide: interviewerStyle(session.interviewer_style).promptGuide,
      rubric: rubricPromptBlock(),
      question,
      competency: planItem?.competency ?? '종합',
      intent: planItem?.intent ?? '답변의 구체성과 직무 연결 확인',
      lookFor: planItem?.lookFor ?? [],
      answer: answerText,
      metricsSummary,
      previousExchanges,
      candidateContext: await buildCandidateContext(session.source_document_id, 12_000),
      allowFollowUp,
    });

    const blindRisks = [
      ...localBlindFlags.map((flag) => `${flag.label}: "${flag.snippet}"`),
      ...result.data.blindRisks.filter(
        (risk) => !localBlindFlags.some((flag) => risk.includes(flag.term)),
      ),
    ].slice(0, 6);

    const saved = await insertInterviewAnswer({
      session_id: session.id,
      user_id: userId,
      sequence: Math.max(0, ...answers.map((answer) => answer.sequence)) + 1,
      question_index: questionIndex,
      kind,
      retry_of: retryOfId,
      question,
      answer: answerText,
      duration_seconds: durationSeconds,
      metrics,
      score_total: result.data.total,
      scores: result.data.scores,
      rationales: result.data.rationales,
      summary: result.data.summary,
      strengths: result.data.strengths,
      improvements: result.data.improvements,
      blind_risks: blindRisks,
      revised_answer: result.data.revisedAnswer,
      model_answer_points: result.data.modelAnswerPoints,
      follow_up_question: result.data.followUpQuestion,
    });
    if (!saved) {
      return { ok: false, error: '답변을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
    }

    const nextStep = kind === 'retry' ? null : computeNextStep(session, [...answers, saved]);
    const completed = kind !== 'retry' && nextStep === null;
    if (kind !== 'retry') await touchInterviewSession(session, completed);

    return {
      ok: true,
      answer: saved,
      nextStep,
      completed,
      usage: await getUsageSnapshot(userId),
    };
  } catch (error) {
    console.error('[interview-answer]', error instanceof Error ? error.message : error);
    return {
      ok: false,
      error: friendlyError(error, '답변을 채점하지 못했습니다. 잠시 후 다시 제출해 주세요.'),
      usage: await getUsageSnapshot(userId),
    };
  }
}
