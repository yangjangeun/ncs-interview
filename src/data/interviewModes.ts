export type InterviewType =
  | 'competency'
  | 'job'
  | 'situation'
  | 'policy'
  | 'executive'
  | 'mixed';

export type InterviewerStyle = 'practical' | 'executive' | 'pressure';

export type InterviewMode = 'real' | 'practice';

export const INTERVIEW_TYPES: Array<{
  id: InterviewType;
  label: string;
  description: string;
  promptGuide: string;
}> = [
  {
    id: 'competency',
    label: '경험·역량 면접 (NCS 구조화)',
    description: '자소서 경험을 NCS 역량 기준으로 깊게 검증',
    promptGuide:
      '과거 행동 기반 구조화 질문. 자소서 경험의 상황·본인 역할·행동·결과를 검증하고 NCS 직업기초능력과 연결한다.',
  },
  {
    id: 'job',
    label: '직무 면접 (직무수행계획)',
    description: '직무기술서 이해도와 입사 후 수행 계획 검증',
    promptGuide:
      '채용공고 직무기술서의 과업, 필요 지식·기술, 입사 후 1년 직무수행계획, 직무 관련 경험의 전이 가능성을 묻는다.',
  },
  {
    id: 'situation',
    label: '상황 면접',
    description: '업무 중 딜레마 상황에서의 판단과 행동',
    promptGuide:
      '실제 공공기관 업무에서 생길 법한 딜레마(민원 갈등, 규정과 효율 충돌, 상사 지시와 원칙 충돌 등)를 제시하고 판단 근거를 묻는다.',
  },
  {
    id: 'policy',
    label: '기관 현안·정책 면접',
    description: '기관 주요 사업·현안에 대한 입장과 대안',
    promptGuide:
      '기관의 주요 사업과 현안을 자료에서 뽑아 입장·근거·반대 측 우려·현실적 대안을 묻는다. 정당이나 정치인 평가는 묻지 않는다.',
  },
  {
    id: 'executive',
    label: '임원·인성 면접',
    description: '공직관, 가치관, 조직 적합성',
    promptGuide:
      '공공기관 구성원으로서의 가치관, 청렴·공정 의식, 조직 생활 태도, 장기 목표를 묻되 블라인드 정보는 묻지 않는다.',
  },
  {
    id: 'mixed',
    label: '종합 실전 (실제 면접 흐름)',
    description: '자기소개부터 경험·직무·현안·마지막 한마디까지',
    promptGuide:
      '1분 자기소개로 시작해 경험 역량, 직무, 상황 또는 현안 질문을 섞고 마지막 질문은 "마지막으로 하고 싶은 말"로 끝낸다.',
  },
];

export const INTERVIEWER_STYLES: Array<{
  id: InterviewerStyle;
  label: string;
  title: string;
  promptGuide: string;
}> = [
  {
    id: 'practical',
    label: '실무 면접관',
    title: '실무진 · 차장',
    promptGuide:
      '직무 디테일과 본인 기여를 꼼꼼히 확인한다. 말투는 정중하지만 구체적 수치와 절차를 집요하게 묻는다.',
  },
  {
    id: 'executive',
    label: '임원 면접관',
    title: '임원 · 본부장',
    promptGuide:
      '큰 그림, 가치관, 기관에 대한 이해와 장기적 기여를 본다. 질문은 짧고 핵심을 찌른다.',
  },
  {
    id: 'pressure',
    label: '압박 면접관',
    title: '외부위원 · 압박형',
    promptGuide:
      '답변의 모순·약한 근거·과장을 바로 지적하고 반대 사례를 들어 반박한다. 단, 인신공격·비하·사적 질문은 하지 않는다.',
  },
];

export function interviewTypeLabel(id: string): string {
  return INTERVIEW_TYPES.find((item) => item.id === id)?.label ?? id;
}

export function interviewerStyle(id: string) {
  return INTERVIEWER_STYLES.find((item) => item.id === id) ?? INTERVIEWER_STYLES[0];
}
