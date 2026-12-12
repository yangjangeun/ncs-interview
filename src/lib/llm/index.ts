/**
 * LLM 호출은 이 파일에서만 합니다.
 * 브라우저·클라이언트 컴포넌트에서 import 하지 마세요.
 */
import { z } from 'zod';

import { serverEnv } from '@/config/env';
import { SAFETY_PROMPT_BLOCK } from '@/config/safety';
import { assertCanUseLlm, persistLlmUsage } from '@/lib/usage';

export type LlmUsageLog = {
  userId: string;
  model: string;
  promptTokens: number | null;
  completionTokens: number | null;
  totalTokens: number | null;
  at: string;
  purpose: string;
};

export type LlmCallResult<T> = {
  data: T;
  usage: LlmUsageLog;
  rawText: string;
};

const InterviewFeedbackSchema = z.object({
  summary: z.string().min(1),
  strengths: z.array(z.string()).min(1).max(4),
  improvements: z.array(z.string()).min(1).max(4),
  followUpQuestion: z.string().min(1),
  score: z.object({
    structure: z.number().int().min(0).max(20),
    evidence: z.number().int().min(0).max(20),
    jobRelevance: z.number().int().min(0).max(20),
    publicService: z.number().int().min(0).max(20),
    clarity: z.number().int().min(0).max(20),
    total: z.number().int().min(0).max(100),
  }),
  blindRisks: z.array(z.string()).max(5),
  revisedAnswer: z.string().min(1),
});

export type InterviewFeedback = z.infer<typeof InterviewFeedbackSchema>;
export type InterviewScore = InterviewFeedback['score'];

const DocumentAnalysisSchema = z.object({
  summary: z.string().min(1).max(1200),
  interviewQuestion: z.string().min(1).max(500),
  debateTopic: z.string().min(1).max(500).nullable(),
  proArguments: z.array(z.string()).max(4),
  conArguments: z.array(z.string()).max(4),
});

export type DocumentAnalysis = z.infer<typeof DocumentAnalysisSchema>;

const DebateFeedbackSchema = z.object({
  summary: z.string().min(1),
  strengths: z.array(z.string()).min(1).max(4),
  improvements: z.array(z.string()).min(1).max(4),
  counterArgument: z.string().min(1),
});

export type DebateFeedback = z.infer<typeof DebateFeedbackSchema>;

const DiscussionOpeningSchema = z.object({
  opening: z.string().min(1),
  firstQuestion: z.string().min(1),
  questionType: z.string().min(1),
});

const DiscussionReplySchema = z.object({
  analysisSummary: z.string().min(1),
  strengths: z.array(z.string()).min(1).max(3),
  improvements: z.array(z.string()).min(1).max(3),
  response: z.string().min(1),
  nextQuestion: z.string().min(1),
  questionType: z.string().min(1),
});

export type DiscussionOpening = z.infer<typeof DiscussionOpeningSchema>;
export type DiscussionReply = z.infer<typeof DiscussionReplySchema>;

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type ProviderId = 'openai' | 'deepseek' | 'gemini';

/** 키·프롬프트 원문 없이 사용량만 기록합니다. */
export async function logLlmUsage(entry: LlmUsageLog): Promise<void> {
  await persistLlmUsage(entry);
}

function pickProvider(): { id: ProviderId; model: string; apiKey: string } {
  if (serverEnv.openAiApiKey) {
    return {
      id: 'openai',
      model: serverEnv.openAiModel,
      apiKey: serverEnv.openAiApiKey,
    };
  }
  if (serverEnv.deepSeekApiKey) {
    return {
      id: 'deepseek',
      model: serverEnv.deepSeekModel,
      apiKey: serverEnv.deepSeekApiKey,
    };
  }
  if (serverEnv.geminiApiKey) {
    return {
      id: 'gemini',
      model: serverEnv.geminiModel,
      apiKey: serverEnv.geminiApiKey,
    };
  }
  throw new Error('LLM API 키가 없습니다. .env를 확인하세요.');
}

function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new Error('LLM 응답에서 JSON을 찾지 못했습니다.');
  }
  return JSON.parse(trimmed.slice(start, end + 1)) as unknown;
}

async function callOpenAiCompatible(options: {
  url: string;
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  temperature: number;
  maxTokens: number;
}): Promise<{ text: string; promptTokens: number | null; completionTokens: number | null; totalTokens: number | null }> {
  const response = await fetch(options.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${options.apiKey}`,
    },
    body: JSON.stringify({
      model: options.model,
      messages: options.messages,
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    throw new Error(`LLM HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };

  return {
    text: payload.choices?.[0]?.message?.content ?? '',
    promptTokens: payload.usage?.prompt_tokens ?? null,
    completionTokens: payload.usage?.completion_tokens ?? null,
    totalTokens: payload.usage?.total_tokens ?? null,
  };
}

async function callGemini(options: {
  apiKey: string;
  model: string;
  system: string;
  user: string;
  temperature: number;
  maxTokens: number;
}): Promise<{ text: string; promptTokens: number | null; completionTokens: number | null; totalTokens: number | null }> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    options.model,
  )}:generateContent?key=${encodeURIComponent(options.apiKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: options.system }] },
      contents: [{ role: 'user', parts: [{ text: options.user }] }],
      generationConfig: {
        temperature: options.temperature,
        maxOutputTokens: options.maxTokens,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
      totalTokenCount?: number;
    };
  };

  const text =
    payload.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? '';

  return {
    text,
    promptTokens: payload.usageMetadata?.promptTokenCount ?? null,
    completionTokens: payload.usageMetadata?.candidatesTokenCount ?? null,
    totalTokens: payload.usageMetadata?.totalTokenCount ?? null,
  };
}

async function completeJson(options: {
  system: string;
  user: string;
  userId: string;
  purpose: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<{ text: string; usage: LlmUsageLog }> {
  await assertCanUseLlm(options.userId);

  const temperature = options.temperature ?? 0.4;
  const maxTokens = options.maxTokens ?? 900;
  const provider = pickProvider();
  let text = '';
  let promptTokens: number | null = null;
  let completionTokens: number | null = null;
  let totalTokens: number | null = null;

  if (provider.id === 'gemini') {
    const result = await callGemini({
      apiKey: provider.apiKey,
      model: provider.model,
      system: options.system,
      user: options.user,
      temperature,
      maxTokens,
    });
    text = result.text;
    promptTokens = result.promptTokens;
    completionTokens = result.completionTokens;
    totalTokens = result.totalTokens;
  } else {
    const url =
      provider.id === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://api.deepseek.com/chat/completions';
    const result = await callOpenAiCompatible({
      url,
      apiKey: provider.apiKey,
      model: provider.model,
      messages: [
        { role: 'system', content: options.system },
        { role: 'user', content: options.user },
      ],
      temperature,
      maxTokens,
    });
    text = result.text;
    promptTokens = result.promptTokens;
    completionTokens = result.completionTokens;
    totalTokens = result.totalTokens;
  }

  const usage: LlmUsageLog = {
    userId: options.userId,
    model: provider.model,
    promptTokens,
    completionTokens,
    totalTokens,
    at: new Date().toISOString(),
    purpose: options.purpose,
  };
  await logLlmUsage(usage);
  return { text, usage };
}

/**
 * 모의면접 답변에 대한 연습용 피드백.
 * 합격 여부를 단정하지 않습니다.
 */
export async function generateInterviewFeedback(input: {
  userId: string;
  competencyName: string;
  question: string;
  answer: string;
  candidateContext: string;
}): Promise<LlmCallResult<InterviewFeedback>> {
  const system = `당신은 공공기관·공기업의 실무 면접위원이자 코치다.
자소서, 채용공고, 직무수행 맥락, 기관 사업·현안 자료를 함께 보고 평가한다.
NCS 역량, 직무수행 가능성, 공공성, 답변의 구체적 근거를 엄격하게 본다.
답변 구조는 결론-상황/과제-행동-결과-직무 연결을 기준으로 본다.
출신학교, 출신지역, 나이, 성별, 가족관계, 외모처럼 블라인드 채용에서
삭제 또는 일반화가 필요한 표현은 blindRisks에 적는다. 해당 정보를 추론하지 않는다.
revisedAnswer는 사용자가 말한 사실만 사용해 60~90초 분량으로 다시 쓴다.
followUpQuestion은 실제 면접관처럼 모호한 근거, 본인 기여, 성과, 기관 적용을 검증한다.
합격 여부는 판단하지 않고 연습용 피드백만 제공한다.
한국어로, 일반 성인이 바로 이해할 문장으로 쓴다.
${SAFETY_PROMPT_BLOCK}

반드시 JSON만 출력한다.
{"summary":"한 줄 총평","strengths":["잘한 점"],"improvements":["고칠 점"],"followUpQuestion":"면접관식 꼬리질문 하나","score":{"structure":0,"evidence":0,"jobRelevance":0,"publicService":0,"clarity":0,"total":0},"blindRisks":["블라인드 위험 표현"],"revisedAnswer":"사용자 사실만 재구성한 수정 답변"}`;

  const user = `[역량] ${input.competencyName}
[가상 지원자 맥락]
${input.candidateContext}
[면접 질문]
${input.question}
[지원자 답변]
${input.answer}`;

  const { text, usage } = await completeJson({
    system,
    user,
    userId: input.userId,
    purpose: 'interview_feedback',
  });

  const parsed = InterviewFeedbackSchema.parse(extractJsonObject(text));
  const total =
    parsed.score.structure +
    parsed.score.evidence +
    parsed.score.jobRelevance +
    parsed.score.publicService +
    parsed.score.clarity;
  return {
    data: { ...parsed, score: { ...parsed.score, total } },
    usage,
    rawText: text,
  };
}

/** 업로드 자료를 면접·토론 연습에 사용할 수 있게 구조화합니다. */
export async function analyzeSourceDocument(input: {
  userId: string;
  kind: string;
  title: string;
  organization: string;
  targetRole: string;
  text: string;
}): Promise<LlmCallResult<DocumentAnalysis>> {
  const system = `당신은 취업 면접 및 시사 토론 학습 자료 분석가다.
제공된 자료에 없는 사실을 지어내지 않는다.
자소서·이력서·채용공고면 공공기관 면접위원 관점에서 질문을 만든다.
기관 주요 사업·현안, 채용공고의 직무기술서, NCS 역량, 직무수행계획,
자소서 경험의 본인 기여와 성과를 연결한 근거 확인형 질문이어야 한다.
출신학교·지역·나이·성별·가족 등 블라인드 정보를 묻지 않는다.
기사·법안이면 중립적인 토론 주제와 찬반 논거를 만든다.
정치인·정당 평가는 하지 않는다.
${SAFETY_PROMPT_BLOCK}

반드시 JSON만 출력한다.
{"summary":"자료 요약","interviewQuestion":"자료 근거형 첫 면접 질문","debateTopic":"토론 주제 또는 null","proArguments":["찬성 논거"],"conArguments":["반대 논거"]}`;

  const user = `[자료 종류] ${input.kind}
[제목] ${input.title}
[기관] ${input.organization || '미입력'}
[직무] ${input.targetRole || '미입력'}
[자료 본문]
${input.text}`;

  const { text, usage } = await completeJson({
    system,
    user,
    userId: input.userId,
    purpose: 'source_document_analysis',
  });

  const parsed = DocumentAnalysisSchema.parse(extractJsonObject(text));
  return { data: parsed, usage, rawText: text };
}

export async function generateDebateFeedback(input: {
  userId: string;
  topic: string;
  stance: 'pro' | 'con';
  argument: string;
  sourceText: string;
}): Promise<LlmCallResult<DebateFeedback>> {
  const system = `당신은 중립적인 토론 코치다.
사용자의 정치 성향을 판단하지 않는다.
주장의 구조, 자료 근거, 반론 대비만 평가한다.
자료에 없는 사실을 지어내지 않는다.
${SAFETY_PROMPT_BLOCK}

반드시 JSON만 출력한다.
{"summary":"한 줄 평가","strengths":["강점"],"improvements":["개선점"],"counterArgument":"상대편의 구체적 반론 하나"}`;

  const user = `[토론 주제] ${input.topic}
[사용자 입장] ${input.stance === 'pro' ? '찬성' : '반대'}
[사용자 주장]
${input.argument}
[근거 자료]
${input.sourceText}`;

  const { text, usage } = await completeJson({
    system,
    user,
    userId: input.userId,
    purpose: 'debate_feedback',
  });

  const parsed = DebateFeedbackSchema.parse(extractJsonObject(text));
  return { data: parsed, usage, rawText: text };
}

export async function generateDiscussionOpening(input: {
  userId: string;
  category: string;
  topic: string;
  sourceText: string;
}): Promise<LlmCallResult<DiscussionOpening>> {
  const system = `당신은 중립적이고 탐구적인 토론 진행자다.
정치·경제·AI·과학·사회·문화 주제를 다룰 수 있다.
정치인·정당 지지나 사용자 정치 성향을 판단하지 않는다.
연구자료가 있으면 자료의 주장, 근거, 한계에서 질문한다.
자료가 없으면 일반적으로 검증 가능한 전제에서 시작한다.
${SAFETY_PROMPT_BLOCK}

반드시 JSON만 출력한다.
{"opening":"주제와 토론 방식 안내","firstQuestion":"첫 질문 하나","questionType":"근거 확인|가정 검토|반론|대안 비교 중 하나"}`;

  const user = `[분야] ${input.category}
[주제] ${input.topic}
[연결 자료]
${input.sourceText || '없음'}`;

  const { text, usage } = await completeJson({
    system,
    user,
    userId: input.userId,
    purpose: 'discussion_opening',
  });
  const parsed = DiscussionOpeningSchema.parse(extractJsonObject(text));
  return { data: parsed, usage, rawText: text };
}

export async function generateDiscussionReply(input: {
  userId: string;
  category: string;
  topic: string;
  sourceText: string;
  history: string;
  answer: string;
}): Promise<LlmCallResult<DiscussionReply>> {
  const system = `당신은 실시간 토론 진행자다.
사용자 답변의 논리 구조, 자료 근거, 반론 대응을 짧게 분석한다.
동의만 반복하지 말고 약한 전제나 빠진 관점을 구체적으로 짚는다.
그 뒤 반론 또는 보충 설명을 한 뒤 질문 하나만 한다.
정치인·정당 지지나 사용자 정치 성향을 판단하지 않는다.
${SAFETY_PROMPT_BLOCK}

반드시 JSON만 출력한다.
{"analysisSummary":"답변 분석","strengths":["강점"],"improvements":["개선점"],"response":"반론 또는 보충 설명","nextQuestion":"다음 질문 하나","questionType":"근거 확인|가정 검토|반론|대안 비교 중 하나"}`;

  const user = `[분야] ${input.category}
[주제] ${input.topic}
[연결 자료]
${input.sourceText || '없음'}
[최근 대화]
${input.history}
[사용자 최신 답변]
${input.answer}`;

  const { text, usage } = await completeJson({
    system,
    user,
    userId: input.userId,
    purpose: 'live_discussion_turn',
  });
  const parsed = DiscussionReplySchema.parse(extractJsonObject(text));
  return { data: parsed, usage, rawText: text };
}

const rubricScore = z.coerce
  .number()
  .transform((value) => Math.max(0, Math.min(20, Math.round(value))));

function stringList(max: number) {
  return z
    .array(z.string())
    .transform((items) => items.map((item) => item.trim()).filter(Boolean).slice(0, max));
}

const InterviewPlanSchema = z.object({
  questions: z
    .array(
      z.object({
        question: z.string().min(1),
        competency: z.string().min(1),
        intent: z.string().min(1),
        lookFor: stringList(4),
      }),
    )
    .min(1),
});

export type InterviewPlan = z.infer<typeof InterviewPlanSchema>;

const MockAnswerEvaluationSchema = z.object({
  scores: z.object({
    structure: rubricScore,
    evidence: rubricScore,
    jobRelevance: rubricScore,
    publicService: rubricScore,
    clarity: rubricScore,
  }),
  rationales: z.object({
    structure: z.string().min(1),
    evidence: z.string().min(1),
    jobRelevance: z.string().min(1),
    publicService: z.string().min(1),
    clarity: z.string().min(1),
  }),
  summary: z.string().min(1),
  strengths: stringList(3),
  improvements: stringList(3),
  blindRisks: stringList(5),
  revisedAnswer: z.string().min(1),
  modelAnswerPoints: stringList(5),
  needsFollowUp: z
    .union([z.boolean(), z.string()])
    .transform((value) => value === true || value === 'true'),
  followUpQuestion: z.string().nullable().optional(),
});

export type MockAnswerEvaluation = Omit<
  z.infer<typeof MockAnswerEvaluationSchema>,
  'followUpQuestion'
> & {
  followUpQuestion: string | null;
  total: number;
};

/** 기관·직무·자료·면접 유형에 맞춘 실전 문항 계획을 만듭니다. */
export async function generateInterviewPlan(input: {
  userId: string;
  organization: string;
  targetRole: string;
  typeGuide: string;
  interviewerGuide: string;
  count: number;
  candidateContext: string;
}): Promise<LlmCallResult<InterviewPlan>> {
  const system = `당신은 공공기관·공기업 면접을 설계하는 면접위원장이다.
지원 기관과 직무, 지원자 자료(자소서·이력서·채용공고·기관 자료)를 근거로
실제 면접에서 나올 법한 질문을 정확히 ${input.count}개 만든다.
[면접 유형] ${input.typeGuide}
[면접관 성향] ${input.interviewerGuide}
규칙:
- 자료에 있는 경험·사업·직무기술서를 구체적으로 인용해 질문을 만든다. 자료가 없으면 해당 기관·직무의 일반적인 공공기관 면접 질문을 만든다.
- 기관에 대해 확실하지 않은 사실은 단정하지 말고 질문 형태로 묻는다.
- 질문은 한 번에 하나만 묻고, 소리 내어 읽기 좋은 2문장 이내 구어체로 쓴다.
- competency에는 평가 역량(NCS 직업기초능력 또는 직무 역량)을 쓴다.
- intent에는 면접관이 이 질문으로 확인하려는 것을 지원자에게 알려주는 한 문장을 쓴다.
- lookFor에는 좋은 답변에 들어가야 할 요소 2~4개를 쓴다.
- 출신학교·지역·나이·성별·가족관계·외모·종교·정치 성향을 묻지 않는다.
${SAFETY_PROMPT_BLOCK}

반드시 JSON만 출력한다.
{"questions":[{"question":"면접 질문","competency":"평가 역량","intent":"질문 의도","lookFor":["좋은 답변 요소"]}]}`;

  const user = `[지원 기관] ${input.organization}
[지원 직무] ${input.targetRole}
[지원자 자료]
${input.candidateContext}`;

  const { text, usage } = await completeJson({
    system,
    user,
    userId: input.userId,
    purpose: 'mock_interview_plan',
    temperature: 0.6,
    maxTokens: 1800,
  });
  const parsed = InterviewPlanSchema.parse(extractJsonObject(text));
  return {
    data: { questions: parsed.questions.slice(0, input.count) },
    usage,
    rawText: text,
  };
}

/**
 * 공개 채점 기준표에 따라 답변을 채점합니다.
 * 각 항목 근거에는 답변 원문 인용을 포함하고, 총점은 서버에서 합산합니다.
 */
export async function evaluateMockAnswer(input: {
  userId: string;
  organization: string;
  targetRole: string;
  interviewerGuide: string;
  rubric: string;
  question: string;
  competency: string;
  intent: string;
  lookFor: string[];
  answer: string;
  metricsSummary: string;
  previousExchanges: string;
  candidateContext: string;
  allowFollowUp: boolean;
}): Promise<LlmCallResult<MockAnswerEvaluation>> {
  const system = `당신은 공공기관·공기업 면접위원이다. 아래 공개 채점 기준표로만 채점한다.
[채점 기준표]
${input.rubric}
채점 규칙:
- 각 항목은 기준표의 점수 구간 문장과 대조해 정수로 매긴다. 후하게 주지 않는다. 평범하게 준비된 답변은 항목당 11~14점 수준이다.
- rationales의 각 항목은 "왜 이 구간인지"를 한두 문장으로 쓰고, 근거가 된 답변 원문 일부를 「」로 인용한다. 답변에 없으면 "언급 없음"이라고 쓴다.
- clarity는 제공된 객관 지표(답변 시간, 말 속도, 군말 횟수)를 반영한다.
- 음성 인식으로 받아 적은 답변일 수 있으니 맞춤법·띄어쓰기 오류는 감점하지 않는다.
- blindRisks에는 출신학교·지역·나이·성별·가족관계·외모 등 블라인드 위반 소지가 있는 표현만 적는다. 정보를 추론하지 않는다.
- revisedAnswer는 지원자가 말한 사실과 지원자 자료에 있는 사실만 사용해, 결론-상황-행동-결과-직무 연결 구조로 60~90초 분량의 말하기용 답변으로 다시 쓴다. 없는 수치나 경험을 지어내지 않고, 필요한 곳은 "(본인 수치)"처럼 빈칸으로 둔다.
- modelAnswerPoints에는 이 질문에서 고득점 답변이 갖춰야 할 핵심 요소를 2~5개 쓴다.
- ${
    input.allowFollowUp
      ? 'needsFollowUp은 근거가 모호하거나 본인 기여·결과·기관 적용 검증이 더 필요할 때 true로 하고, followUpQuestion에 면접관 성향에 맞는 꼬리질문 하나를 쓴다. 충분하면 false와 null.'
      : 'needsFollowUp은 false, followUpQuestion은 null로 둔다.'
  }
[면접관 성향] ${input.interviewerGuide}
합격 여부나 합격 가능성은 절대 말하지 않는다. 연습용 피드백만 준다.
${SAFETY_PROMPT_BLOCK}

반드시 JSON만 출력한다.
{"scores":{"structure":0,"evidence":0,"jobRelevance":0,"publicService":0,"clarity":0},"rationales":{"structure":"","evidence":"","jobRelevance":"","publicService":"","clarity":""},"summary":"한 줄 총평","strengths":["잘한 점"],"improvements":["바로 고칠 점"],"blindRisks":[],"revisedAnswer":"수정 답변","modelAnswerPoints":["고득점 요소"],"needsFollowUp":false,"followUpQuestion":null}`;

  const user = `[지원 기관] ${input.organization}
[지원 직무] ${input.targetRole}
[지원자 자료]
${input.candidateContext}
[이번 세션 이전 문답]
${input.previousExchanges || '없음'}
[질문] ${input.question}
[평가 역량] ${input.competency}
[질문 의도] ${input.intent}
[좋은 답변 요소] ${input.lookFor.join(' / ')}
[객관 지표] ${input.metricsSummary}
[지원자 답변]
${input.answer}`;

  const { text, usage } = await completeJson({
    system,
    user,
    userId: input.userId,
    purpose: 'mock_interview_evaluation',
    temperature: 0.2,
    maxTokens: 2000,
  });
  const parsed = MockAnswerEvaluationSchema.parse(extractJsonObject(text));
  const total =
    parsed.scores.structure +
    parsed.scores.evidence +
    parsed.scores.jobRelevance +
    parsed.scores.publicService +
    parsed.scores.clarity;
  const followUpQuestion =
    input.allowFollowUp && parsed.needsFollowUp && parsed.followUpQuestion?.trim()
      ? parsed.followUpQuestion.trim()
      : null;
  return {
    data: { ...parsed, followUpQuestion, needsFollowUp: Boolean(followUpQuestion), total },
    usage,
    rawText: text,
  };
}
