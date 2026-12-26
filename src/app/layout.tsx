import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import { Navbar } from '@/components/Navbar';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'DSA 45 — Striver A2Z + Codeforces Tracker',
  description:
    'Track your 45-day DSA grind across 423 unique Striver A2Z problems and 90 Codeforces slots, compete on the live leaderboard, and keep your streak alive.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-zinc-950 text-zinc-100">
        <AuthProvider>
          <Navbar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
            {children}
          </main>
          <footer className="border-t border-zinc-900 py-5 text-center font-mono text-xs text-zinc-600">
            45-Day DSA Schedule · 423 Striver A2Z + 90 Codeforces · Built for consistency
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
