/**
 * 개발용 가상 지원자.
 * 실제 이력서·실명 데이터는 쓰지 않습니다.
 */
export type SampleCandidate = {
  id: string;
  displayName: string;
  targetOrg: string;
  targetRole: string;
  education: string;
  experienceSummary: string;
  motivation: string;
  strengths: string[];
  ncsFocus: string[];
};

export const SAMPLE_CANDIDATE: SampleCandidate = {
  id: 'sample-kim-public-01',
  displayName: '김예시',
  targetOrg: '가상의 광역시 상수도사업단',
  targetRole: '일반행정 신입',
  education: '가상대학교 행정학과 졸업(예정)',
  experienceSummary:
    '교내 봉사동아리에서 민원 안내 자원활동을 했고, 시 도서관 단기 근로로 이용자 안내를 경험했다. 실제 공공기관 정규직 경력은 없다.',
  motivation:
    '시민이 매일 쓰는 공공서비스가 끊기지 않게 뒷받침하는 일에 관심이 있다. 상수도처럼 생활 밀착형 행정에서 절차를 정확히 익히고 싶다.',
  strengths: ['자료 정리', '차분한 응대', '기한 지키기'],
  ncsFocus: ['의사소통능력', '문제해결능력', '직업윤리'],
};
