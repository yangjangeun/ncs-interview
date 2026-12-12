'use client';

import { useSpeaker } from '@/lib/speech';

export function SpeakButton({ text, label = '소리로 듣기' }: { text: string; label?: string }) {
  const { supported, speaking, speak, stop } = useSpeaker();
  if (!supported) return null;
  return (
    <button
      type="button"
      onClick={() => (speaking ? stop() : speak(text))}
      className="border border-line bg-paper px-3 py-1 text-xs font-semibold hover:bg-wash"
    >
      {speaking ? '멈추기' : label}
    </button>
  );
}
