/**
 * 공공기관 면접 연습에 쓰는 NCS 역량·질문 풀.
 * 공식 평가표를 대체하지 않으며, 연습용 안내입니다.
 */
export type NcsCompetency = {
  id: string;
  name: string;
  summary: string;
  /** 세션 첫 질문에 쓰는 연습용 질문 풀 */
  questions: string[];
};

export const NCS_COMPETENCIES: NcsCompetency[] = [
  {
    id: 'communication',
    name: '의사소통능력',
    summary: '상대 말을 정확히 이해하고, 상황에 맞게 분명하게 전달하는 능력',
    questions: [
      '민원인이 절차를 이해하지 못해 언성을 높인다면, 어떻게 응대하시겠습니까?',
      '동료가 보낸 공문이 애매해 해석이 갈릴 때, 어떻게 확인하시겠습니까?',
      '상급자에게 일정 지연을 보고해야 한다면 무엇을 먼저 말씀하시겠습니까?',
      '비대면 안내 문구를 다시 써야 한다면, 어떤 기준으로 고치시겠습니까?',
      '민원 응대 중 본인이 잘 모르는 규정이 나오면 어떻게 하시겠습니까?',
      '회의에서 본인 설명이 길어져 사람들이 지친다면 어떻게 정리하시겠습니까?',
    ],
  },
  {
    id: 'problem-solving',
    name: '문제해결능력',
    summary: '문제를 정리하고, 가능한 선택지를 비교해 현실적인 방안을 고르는 능력',
    questions: [
      '제출 마감이 다가오는데 필요한 자료가 부서 간에 어긋나 있다면 어떻게 하시겠습니까?',
      '같은 민원이 반복된다면 원인을 어떻게 찾아 보시겠습니까?',
      '두 규정이 서로 다르게 읽힐 때 우선순위를 어떻게 정하시겠습니까?',
      '갑자기 인력이 빠져 당일 업무가 밀리면 무엇을 먼저 하시겠습니까?',
      '시스템 장애로 접수가 멈췄다면 시민에게 어떻게 안내하시겠습니까?',
      '작은 오류를 발견했는데 고치면 일정이 하루 밀린다면 어떻게 판단하시겠습니까?',
    ],
  },
  {
    id: 'work-ethics',
    name: '직업윤리',
    summary: '공정성·청렴·비밀 유지를 지키며 공적 업무를 수행하는 태도',
    questions: [
      '친한 지인이 업무상 편의를 부탁한다면 어떻게 하시겠습니까?',
      '민원 처리 중 알게 된 개인정보를 다른 자리에서 물어볼 때 어떻게 하시겠습니까?',
      '선물이라며 작은 답례품을 건네는 민원인이 있다면 어떻게 하시겠습니까?',
      '동료가 규정을 살짝 어기자고 제안하면 어떻게 대응하시겠습니까?',
      '본인 실수로 민원인에게 잘못된 안내를 했다면 다음에 무엇을 하시겠습니까?',
      '업무 자료를 퇴근 후 개인 메신저로 보내 달라는 요청이 오면 어떻게 하시겠습니까?',
    ],
  },
  {
    id: 'resource-management',
    name: '자원관리능력',
    summary: '시간·인력·예산을 낭비 없이 배분하고 점검하는 능력',
    questions: [
      '하루 안에 처리해야 할 업무가 세 건 겹치면 우선순위를 어떻게 정하시겠습니까?',
      '행사 준비 예산이 빠듯할 때 무엇을 줄이고 무엇을 남기시겠습니까?',
      '주간 업무가 예상보다 빨리 끝났다면 남는 시간을 어떻게 쓰시겠습니까?',
      '임시 인력이 하루만 배정된다면 어떤 일에 먼저 붙이시겠습니까?',
      '비품이 부족한데 구매까지 시간이 걸린다면 어떻게 버티시겠습니까?',
      '마감 직전 추가 요청이 들어오면 수용 여부를 무엇으로 판단하시겠습니까?',
    ],
  },
  {
    id: 'interpersonal',
    name: '대인관계능력',
    summary: '동료·상급자·민원인과 신뢰를 쌓고 갈등을 줄이는 능력',
    questions: [
      '팀 회의에서 본인 의견과 다른 결론이 났을 때 어떻게 하시겠습니까?',
      '업무 방식이 다른 동료와 협업해야 한다면 어떻게 맞춰 가시겠습니까?',
      '민원인이 특정 직원을 찾으며 화를 내면 어떻게 자리를 정리하시겠습니까?',
      '신규 직원이 실수를 반복할 때 어떻게 도와주시겠습니까?',
      '다른 부서와 협조가 잘 안 될 때 먼저 무엇을 하시겠습니까?',
      '칭찬과 지적을 동시에 전달해야 한다면 어떤 순서로 말씀하시겠습니까?',
    ],
  },
];

/** 하위 호환: 대표 질문 1개 */
export function primaryQuestion(competency: NcsCompetency): string {
  return competency.questions[0] ?? '';
}

export function pickRandomQuestion(
  competency: NcsCompetency,
  exclude: string[] = [],
): string {
  const pool = competency.questions.filter((q) => !exclude.includes(q));
  const source = pool.length > 0 ? pool : competency.questions;
  const index = Math.floor(Math.random() * source.length);
  return source[index] ?? competency.questions[0] ?? '';
}
