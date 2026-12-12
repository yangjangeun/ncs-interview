import { INTERVIEW_RUBRIC, RUBRIC_MAX_PER_ITEM, scoreBand } from '@/data/interviewRubric';
import { RECOMMENDED_CPM, RECOMMENDED_SECONDS } from '@/lib/interviewMetrics';
import type { InterviewAnswerRow } from '@/types/database';

import { SpeakButton } from './SpeakButton';

function metricTone(ok: boolean) {
  return ok ? 'text-accent' : 'text-ink';
}

export function AnswerFeedback({
  answer,
  previous,
  showAnswer = true,
}: {
  answer: InterviewAnswerRow;
  previous?: InterviewAnswerRow | null;
  showAnswer?: boolean;
}) {
  const band = scoreBand(answer.score_total);
  const delta = previous ? answer.score_total - previous.score_total : null;
  const { metrics } = answer;
  const durationOk =
    metrics.durationSeconds !== null &&
    metrics.durationSeconds >= RECOMMENDED_SECONDS.min &&
    metrics.durationSeconds <= RECOMMENDED_SECONDS.max;
  const speedOk =
    metrics.charsPerMinute !== null &&
    metrics.charsPerMinute >= RECOMMENDED_CPM.min &&
    metrics.charsPerMinute <= RECOMMENDED_CPM.max;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-4">
        <p className="text-4xl font-bold">
          {answer.score_total}
          <span className="text-base font-normal text-ink-soft"> / 100</span>
        </p>
        <p className={`pb-1 font-semibold ${band.tone}`}>{band.label}</p>
        {delta !== null ? (
          <p className="pb-1 text-sm font-semibold">
            이전 답변 대비 {delta >= 0 ? `+${delta}` : delta}점
          </p>
        ) : null}
      </div>
      <p className="text-sm leading-6">{answer.summary}</p>

      {showAnswer ? (
        <details className="border border-line bg-paper p-3 text-sm">
          <summary className="cursor-pointer font-semibold">내 답변 보기</summary>
          <p className="mt-2 whitespace-pre-wrap leading-6 text-ink-soft">{answer.answer}</p>
        </details>
      ) : null}

      <div className="space-y-3">
        {INTERVIEW_RUBRIC.map((criterion) => {
          const value = answer.scores[criterion.key] ?? 0;
          const before = previous?.scores[criterion.key];
          return (
            <div key={criterion.key}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold">{criterion.label}</span>
                <span>
                  {value} / {RUBRIC_MAX_PER_ITEM}
                  {before !== undefined && before !== value ? (
                    <span className="ml-2 text-xs text-ink-soft">
                      ({value - before >= 0 ? '+' : ''}
                      {value - before})
                    </span>
                  ) : null}
                </span>
              </div>
              <div className="mt-1 h-2 bg-wash">
                <div
                  className="h-2 bg-accent"
                  style={{ width: `${(value / RUBRIC_MAX_PER_ITEM) * 100}%` }}
                />
              </div>
              {answer.rationales[criterion.key] ? (
                <p className="mt-1 text-xs leading-5 text-ink-soft">
                  {answer.rationales[criterion.key]}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="grid gap-3 text-sm sm:grid-cols-4">
        <div className="border border-line bg-paper p-3">
          <p className="text-xs text-ink-soft">답변 시간</p>
          <p className={`font-semibold ${metricTone(durationOk)}`}>
            {metrics.durationSeconds !== null ? `${metrics.durationSeconds}초` : '측정 안 됨'}
          </p>
          <p className="text-xs text-ink-soft">
            권장 {RECOMMENDED_SECONDS.min}~{RECOMMENDED_SECONDS.max}초
          </p>
        </div>
        <div className="border border-line bg-paper p-3">
          <p className="text-xs text-ink-soft">말 속도</p>
          <p className={`font-semibold ${metricTone(speedOk)}`}>
            {metrics.charsPerMinute !== null ? `분당 ${metrics.charsPerMinute}자` : '음성 답변 때 측정'}
          </p>
          <p className="text-xs text-ink-soft">
            권장 {RECOMMENDED_CPM.min}~{RECOMMENDED_CPM.max}자
          </p>
        </div>
        <div className="border border-line bg-paper p-3">
          <p className="text-xs text-ink-soft">군말(음·어·그…)</p>
          <p className={`font-semibold ${metricTone(metrics.fillerCount <= 2)}`}>
            {metrics.fillerCount}회
          </p>
          <p className="text-xs text-ink-soft">2회 이하 권장</p>
        </div>
        <div className="border border-line bg-paper p-3">
          <p className="text-xs text-ink-soft">수치 근거</p>
          <p className={`font-semibold ${metricTone(metrics.hasNumbers)}`}>
            {metrics.hasNumbers ? '포함' : '없음'}
          </p>
          <p className="text-xs text-ink-soft">성과는 숫자로</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <p className="text-sm font-semibold">잘한 점</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">
            {answer.strengths.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
        <div>
          <p className="text-sm font-semibold">바로 고칠 점</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">
            {answer.improvements.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </div>

      {answer.blind_risks.length > 0 ? (
        <div className="border border-line bg-wash p-3 text-sm">
          <p className="font-semibold">블라인드 채용 주의 표현</p>
          <ul className="mt-1 list-disc pl-5 leading-6">
            {answer.blind_risks.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-ink-soft">
            학교·지역·나이·성별·가족 정보는 일반화하거나 빼고 말하세요.
          </p>
        </div>
      ) : null}

      {answer.model_answer_points.length > 0 ? (
        <div>
          <p className="text-sm font-semibold">고득점 답변에 들어가야 할 요소</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-6">
            {answer.model_answer_points.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="border border-accent bg-paper p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">내 사실로 다시 쓴 추천 답변</p>
          <SpeakButton text={answer.revised_answer} label="모범 답변 듣기" />
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{answer.revised_answer}</p>
        <p className="mt-2 text-xs text-ink-soft">
          괄호 빈칸은 본인의 실제 수치·사례로 채우세요. 외우기보다 구조를 익히는 용도입니다.
        </p>
      </div>
    </div>
  );
}
