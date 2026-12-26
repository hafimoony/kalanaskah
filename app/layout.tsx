import type { Metadata } from 'next';
import { Newsreader, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'KalaNaskah',
  description: 'Studio fiksi interaktif bercabang.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className={`${newsreader.variable} ${jakarta.variable}`}>
      <head>
        <link rel="stylesheet" href="/xyflow.css" />
      </head>
      <body className="bg-[#FAF9F6] text-[#1C1917] font-sans antialiased selection:bg-[#8C3B2B]/15">
        {children}
      </body>
    </html>
  );
}