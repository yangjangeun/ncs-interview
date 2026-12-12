import type { UsageSnapshot } from '@/lib/usage';

type UsageMeterProps = {
  usage: UsageSnapshot;
};

export function UsageMeter({ usage }: UsageMeterProps) {
  return (
    <div className="border border-line bg-wash px-4 py-3 text-sm text-ink-soft">
      <p>
        오늘 남은 횟수{' '}
        <span className="font-semibold text-ink">
          {usage.dailyRemaining}/{usage.dailyLimit}
        </span>
        <span className="mx-2 text-line">|</span>
        이번 달{' '}
        <span className="font-semibold text-ink">
          {usage.monthlyRemaining}/{usage.monthlyLimit}
        </span>
      </p>
      {!usage.allowed && usage.blockReason ? (
        <p className="mt-1 text-ink">{usage.blockReason}</p>
      ) : null}
    </div>
  );
}
