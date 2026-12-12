import Link from 'next/link';

export function HeaderFallback() {
  return (
    <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
      <Link
        href="/"
        className="font-[family-name:var(--font-display-kr)] text-2xl font-bold tracking-tight text-ink"
      >
        공면연습
      </Link>
      <div className="h-8 w-28 bg-wash" aria-hidden />
    </header>
  );
}
