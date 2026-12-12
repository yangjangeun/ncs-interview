import type { Metadata } from 'next';
import { Noto_Sans_KR, Noto_Serif_KR } from 'next/font/google';

import './globals.css';

const sans = Noto_Sans_KR({
  subsets: ['latin'],
  weight: ['400', '500', '700'],
  variable: '--font-sans-kr',
});

const display = Noto_Serif_KR({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-display-kr',
});

export const metadata: Metadata = {
  title: '공면연습 | 공공기관·공기업 실전면접',
  description:
    '자소서·공고·기관 현안 기반 꼬리질문, NCS 답변 채점, 블라인드 점검과 수정 답변을 제공하는 실전 훈련 도구.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="ko" className={`${sans.variable} ${display.variable} h-full`}>
      <body className="min-h-full antialiased">{children}</body>
    </html>
  );
}
