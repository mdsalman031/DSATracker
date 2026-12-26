import type { Metadata } from 'next';
import { Suspense } from 'react';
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
    'A serene, modern 45-day DSA tracker across 423 unique Striver A2Z problems and 90 Codeforces slots, with live rankings, public profiles, and permission-based note sharing.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-white text-zinc-950 selection:bg-sky-100 selection:text-zinc-950">
        <AuthProvider>
          <Suspense
            fallback={
              <header className="sticky top-0 z-40 h-16 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl" />
            }
          >
            <Navbar />
          </Suspense>
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">
            {children}
          </main>
          <footer className="border-t border-zinc-200/70 bg-white/60 py-6 text-center text-xs text-zinc-400">
            <span className="font-medium text-zinc-600">DSA 45</span> · 423 Striver A2Z · 90 Codeforces · Built for calm, daily consistency
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
