# 공면연습

공공기관 신입 지원자를 위한 **NCS 역량 모의면접** 웹앱입니다.  
합격 보장 앱이 아니라, 질문·답변·연습용 피드백을 반복하는 도구입니다.

기능 단위 스펙은 [`FEATURES.md`](./FEATURES.md)를 보세요.

## 포함

- Next.js App Router + TypeScript + Tailwind
- 서버 전용 LLM 1파일 + zod 검증
- Supabase 이메일 로그인 / 프로필 RLS
- LLM 사용량 로그 + 일·월 한도(설정값)
- 1문항·연속 세션 연습 기록
- 일/월 LLM 한도 + 세션 턴 상한(설정값)
- PDF·DOCX·TXT·MD 자료 업로드(비공개 Storage)
- 자료 기반 토론 → 면접 → 통합 피드백 리포트
- 정치·경제·AI 등 주제 또는 연구자료 기반 실시간 AI 토론
- 공공기관 면접 5개 항목 채점·블라인드 점검·수정 답변·꼬리질문
- **실전 모의면접(메인)**: 면접관 음성 질문, 준비·답변 타이머, 음성 받아쓰기,
  면접 유형 6종·면접관 3종, 공개 채점 기준표, 모범 답변 듣기, 재도전·점수 추이

## 시작

```bash
cd c:\xampp\htdocs\ncs-interview
cp .env.example .env
```

`.env`에 LLM 키 하나와 Supabase 자동 설치용 값을 넣은 뒤:

```bash
npm install
npm run setup:supabase
npm run verify:setup
npm run dev
```

`setup:supabase`가 프로젝트 생성/연결, 001~010 SQL 적용, URL·공개키
`.env` 반영까지 처리합니다.

- 원격: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_ORG_ID`,
  `SUPABASE_DB_PASSWORD` 사용
- 기존 원격: 위 값과 `SUPABASE_PROJECT_REF` 사용
- 로컬: Docker가 있으면 로컬 Supabase를 자동 시작

## 패키지

| 패키지 | 이유 |
|--------|------|
| zod | LLM JSON 검증 |
| @supabase/supabase-js | Auth·DB |
| @supabase/ssr | 쿠키 세션 |
| unpdf | PDF 텍스트 추출 |
| mammoth | DOCX 텍스트 추출 |
| supabase (dev) | 프로젝트·DB 마이그레이션 자동화 |

## 배포 (GitHub → Vercel 예시)

1. GitHub에 새 저장소 생성 후 `ncs-interview` 푸시  
2. Vercel에서 Import → Framework: Next.js  
3. Environment Variables에 `.env.example` 항목 등록  
4. Supabase Auth URL에 배포 도메인 추가 (Redirect URLs)

GitHub Secrets에 `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`,
`SUPABASE_DB_PASSWORD`를 넣으면 main/master의 마이그레이션 변경이 자동 적용됩니다.

시크릿(`.env`)은 커밋하지 마세요.

## 금지

- 정치 성향 판정
- 합격 보장 문구
- 얼굴·표정 분석

