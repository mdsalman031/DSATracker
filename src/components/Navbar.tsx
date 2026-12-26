'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowUpRight,
  Code2,
  LogOut,
  NotebookPen,
  Trophy,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from './AuthProvider';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, pendingNoteRequests, signOut, loading } = useAuth();

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  const navItems = [
    { href: '/', label: 'Tracker', icon: Code2, badge: 0 },
    { href: '/leaderboard', label: 'Leaderboard', icon: Trophy, badge: 0 },
    ...(user
      ? [
          {
            href: '/notes',
            label: 'Notes',
            icon: NotebookPen,
            badge: pendingNoteRequests,
          },
          { href: '/profile', label: 'Profile', icon: UserIcon, badge: 0 },
        ]
      : []),
  ];

  const initials = (profile?.display_name || user?.email || 'U')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
        {/* Brand */}
        <Link href="/" className="group flex shrink-0 items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-950 text-white shadow-sm transition group-hover:scale-[1.03]">
            <span className="font-mono text-xs font-bold tracking-tighter">45</span>
          </div>
          <div className="leading-none">
            <div className="text-sm font-semibold tracking-tight text-zinc-950">DSA 45</div>
            <div className="mt-0.5 hidden text-[10px] font-medium text-zinc-400 sm:block">
              Striver · Codeforces
            </div>
          </div>
        </Link>

        {/* Center Navigation Pill */}
        <nav className="flex items-center gap-0.5 rounded-full border border-zinc-200/80 bg-zinc-50/80 p-1 sm:gap-1">
          {navItems.map(({ href, label, icon: Icon, badge }) => {
            const active =
              href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-label={badge > 0 ? `${label} (${badge} pending)` : label}
                className={`relative flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium transition sm:px-3.5 ${
                  active
                    ? 'bg-white text-zinc-950 shadow-[0_1px_3px_rgba(9,9,11,0.08)]'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-sky-600' : ''}`} />
                <span className="hidden xs:inline sm:inline">{label}</span>
                {badge > 0 && (
                  <span
                    className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[9px] font-semibold text-white ring-2 ring-white"
                    title={`${badge} pending note request${badge === 1 ? '' : 's'}`}
                  >
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {loading ? (
            <div className="h-8 w-16 animate-pulse rounded-full bg-zinc-100" />
          ) : user ? (
            <>
              {profile?.username && (
                <Link
                  href={`/u/${profile.username}`}
                  className="hidden items-center gap-2 rounded-full border border-zinc-200/80 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:text-zinc-950 md:flex"
                  title="View my public profile"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-sky-100 to-emerald-100 font-mono text-[10px] font-semibold text-zinc-900">
                    {initials}
                  </span>
                  <span className="max-w-[100px] truncate">{profile.display_name}</span>
                </Link>
              )}
              <button
                onClick={handleSignOut}
                title="Sign out"
                className="flex h-8 items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-2.5 text-xs font-medium text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-950"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                href="/login"
                className="flex h-8 items-center rounded-full px-3 text-xs font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-950"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="hidden h-8 items-center gap-1 rounded-full bg-zinc-950 px-3.5 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800 sm:flex"
              >
                <span>Start</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
