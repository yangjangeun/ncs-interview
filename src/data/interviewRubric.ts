/**
 * 공공기관 면접 답변 채점 기준표.
 * 화면에 공개하는 기준과 LLM 채점 프롬프트가 같은 문장을 써야 합니다.
 */
export type RubricKey =
  | 'structure'
  | 'evidence'
  | 'jobRelevance'
  | 'publicService'
  | 'clarity';

export type RubricCriterion = {
  key: RubricKey;
  label: string;
  description: string;
  anchors: Array<{ range: string; text: string }>;
  tip: string;
};

export const RUBRIC_MAX_PER_ITEM = 20;

export const INTERVIEW_RUBRIC: RubricCriterion[] = [
  {
    key: 'structure',
    label: '구조',
    description: '결론을 먼저 말하고 상황·과제·행동·결과·직무 연결 순서로 정리했는가',
    anchors: [
      { range: '18-20', text: '첫 문장에 결론, 상황→행동→결과→직무 연결이 빠짐없이 이어짐' },
      { range: '13-17', text: '결론과 핵심 흐름은 있으나 한 단계가 약하거나 순서가 섞임' },
      { range: '8-12', text: '경험 나열 위주, 결론이나 결과·직무 연결 중 둘 이상 빠짐' },
      { range: '0-7', text: '질문과 무관하거나 흐름 없이 생각나는 대로 말함' },
    ],
    tip: '"결론 한 문장 → 당시 상황 → 내가 한 행동 → 결과 수치 → 입사 후 적용" 순서로 말해 보세요.',
  },
  {
    key: 'evidence',
    label: '근거',
    description: '본인 행동과 성과를 구체적 사실·수치·사례로 증명했는가',
    anchors: [
      { range: '18-20', text: '본인 역할이 분명하고 수치·전후 비교 등 검증 가능한 근거가 있음' },
      { range: '13-17', text: '구체적 사례는 있으나 본인 기여 또는 결과 근거가 약함' },
      { range: '8-12', text: '"열심히 했다" 등 추상적 표현 위주, 사례가 흐릿함' },
      { range: '0-7', text: '근거 없이 주장만 함' },
    ],
    tip: '"우리"가 아니라 "제가" 한 행동과, 숫자로 말할 수 있는 결과를 하나 넣으세요.',
  },
  {
    key: 'jobRelevance',
    label: '직무연관',
    description: '지원 직무·채용공고의 직무기술서·NCS 역량과 경험을 연결했는가',
    anchors: [
      { range: '18-20', text: '직무 과업과 경험을 명확히 연결하고 입사 후 수행 계획까지 제시' },
      { range: '13-17', text: '직무 연결은 있으나 일반론 수준' },
      { range: '8-12', text: '직무와의 관련성이 약하거나 억지로 연결' },
      { range: '0-7', text: '직무 언급이 없음' },
    ],
    tip: '공고의 직무기술서 단어 하나를 골라 "이 경험이 ○○ 업무에서 이렇게 쓰입니다"로 마무리하세요.',
  },
  {
    key: 'publicService',
    label: '공공성',
    description: '공정·청렴·국민 편익 등 공공기관 구성원의 관점과 기관 사업·현안 이해가 드러나는가',
    anchors: [
      { range: '18-20', text: '기관 사업·현안을 정확히 이해하고 국민·이해관계자 관점에서 판단' },
      { range: '13-17', text: '공공성 언급은 있으나 기관 특성과의 연결이 약함' },
      { range: '8-12', text: '사기업 답변과 구별되지 않음' },
      { range: '0-7', text: '공공성에 어긋나는 판단이 포함됨' },
    ],
    tip: '"이 판단이 국민(이용자)에게 어떤 영향을 주는가"를 한 문장 덧붙이세요.',
  },
  {
    key: 'clarity',
    label: '전달력',
    description: '간결하고 명확한 문장, 적절한 길이, 군말 없이 핵심이 전달되는가',
    anchors: [
      { range: '18-20', text: '60~90초 분량, 문장이 짧고 군말 없이 핵심이 바로 들림' },
      { range: '13-17', text: '대체로 명확하나 일부 장황하거나 반복됨' },
      { range: '8-12', text: '문장이 길고 군말·반복이 많아 핵심이 흐려짐' },
      { range: '0-7', text: '지나치게 짧거나 길어 이해하기 어려움' },
    ],
    tip: '한 문장에 한 가지 내용만 담고, "음·어·그" 대신 잠깐 멈추세요.',
  },
];

export function rubricPromptBlock(): string {
  return INTERVIEW_RUBRIC.map(
    (item) =>
      `- ${item.key}(${item.label}, 0~${RUBRIC_MAX_PER_ITEM}점): ${item.description}\n` +
      item.anchors.map((anchor) => `  · ${anchor.range}점: ${anchor.text}`).join('\n'),
  ).join('\n');
}

/** 연습 수준 구간. 합격 가능성을 뜻하지 않습니다. */
export function scoreBand(total: number): { label: string; tone: string } {
  if (total >= 85) return { label: '우수', tone: 'text-accent' };
  if (total >= 70) return { label: '양호', tone: 'text-accent' };
  if (total >= 55) return { label: '보완 필요', tone: 'text-ink' };
  return { label: '집중 보완', tone: 'text-ink' };
}
