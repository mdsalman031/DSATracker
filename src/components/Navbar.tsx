'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Code2, Flame, LogIn, LogOut, NotebookPen, Trophy, User as UserIcon } from 'lucide-react';
import { useAuth } from './AuthProvider';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut, loading } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  const navItems = [
    { href: '/', label: 'Tracker', icon: Code2 },
    { href: '/leaderboard', label: 'Leaderboard', icon: Trophy },
    ...(user
      ? [
          { href: '/notes', label: 'Notes', icon: NotebookPen },
          { href: '/profile', label: 'Profile', icon: UserIcon },
        ]
      : []),
  ];

  const initials = (profile?.display_name || user?.email || 'U')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-zinc-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-zinc-100 transition hover:opacity-90">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <Flame className="h-4 w-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">DSA 45</div>
            <div className="hidden font-mono text-[10px] text-zinc-500 sm:block">
              Striver A2Z + Codeforces
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
                  active
                    ? 'bg-zinc-800/90 text-zinc-100'
                    : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {loading ? (
            <div className="h-8 w-20 animate-pulse rounded-md bg-zinc-900" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/profile"
                className="hidden items-center gap-2 rounded-md border border-zinc-800 bg-zinc-900/70 px-2.5 py-1 text-xs text-zinc-200 transition hover:border-zinc-700 sm:flex"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded bg-emerald-500/15 font-mono text-[10px] font-semibold text-emerald-400">
                  {initials}
                </span>
                <span className="max-w-[120px] truncate">
                  {profile?.display_name || user.email}
                </span>
              </Link>
              <button
                onClick={handleSignOut}
                title="Sign out"
                className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-400 transition hover:border-zinc-700 hover:text-zinc-100"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                className="flex h-8 items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 text-xs font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign in</span>
              </Link>
              <Link
                href="/signup"
                className="hidden h-8 items-center rounded-md bg-emerald-500 px-3 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 sm:flex"
              >
                Start tracking
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
