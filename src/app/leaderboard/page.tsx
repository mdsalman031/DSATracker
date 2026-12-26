'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Award, Flame, Loader2, RefreshCw, Trophy } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { LeaderboardEntry } from '@/lib/types';
import { TOTAL_DAYS, TOTAL_PROBLEMS } from '@/data/schedule';

type SortKey = 'total' | 'striver' | 'cf' | 'streak';

function formatRelative(ts: string | null): string {
  if (!ts) return '—';
  const diffMs = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function LeaderboardPage() {
  const { user } = useAuth();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('total');

  const fetchLeaderboard = useCallback(async (showSpinner = true) => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    if (showSpinner) setLoading(true);
    setError('');
    try {
      const { data, error: rpcError } = await supabase.rpc('get_leaderboard');
      if (rpcError) {
        setError(rpcError.message);
        return;
      }
      setEntries((data ?? []) as LeaderboardEntry[]);
    } catch {
      setError('Failed to load leaderboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        void fetchLeaderboard(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fetchLeaderboard]);

  const sorted = useMemo(() => {
    const copy = [...entries];
    copy.sort((a, b) => {
      if (sortBy === 'striver') return Number(b.striver_solved) - Number(a.striver_solved);
      if (sortBy === 'cf') return Number(b.cf_solved) - Number(a.cf_solved);
      if (sortBy === 'streak') return Number(b.current_streak) - Number(a.current_streak);
      return (
        Number(b.total_solved) - Number(a.total_solved) ||
        Number(b.days_completed) - Number(a.days_completed) ||
        Number(b.current_streak) - Number(a.current_streak)
      );
    });
    return copy;
  }, [entries, sortBy]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
              Leaderboard
            </h1>
          </div>
          <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
            Live rankings across all {TOTAL_PROBLEMS} problems (Striver A2Z + Codeforces)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-xs">
            {(
              [
                ['total', 'Total'],
                ['striver', 'Striver'],
                ['cf', 'CF'],
                ['streak', 'Streak'],
              ] as Array<[SortKey, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setSortBy(key)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  sortBy === key
                    ? 'bg-zinc-800 text-zinc-100'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => void fetchLeaderboard(true)}
            disabled={loading || !isSupabaseConfigured}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:text-zinc-100 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-center text-sm text-amber-200">
          Connect Supabase environment variables (`NEXT_PUBLIC_SUPABASE_URL` and
          `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and run `supabase/schema.sql` to activate the live
          leaderboard.
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-sm text-red-200">
          {error}
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900/40 py-16 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading rankings...
        </div>
      ) : sorted.length === 0 ? (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-12 text-center">
          <Award className="mx-auto mb-3 h-8 w-8 text-zinc-600" />
          <p className="text-sm font-medium text-zinc-300">No challengers yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Be the first to sign up and log a solved problem!
          </p>
          {!user && (
            <Link
              href="/signup"
              className="mt-4 inline-flex rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
            >
              Join the challenge
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-950/70 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                <tr>
                  <th className="px-4 py-3 w-14">Rank</th>
                  <th className="px-4 py-3">Coder</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right hidden sm:table-cell">Striver</th>
                  <th className="px-4 py-3 text-right hidden sm:table-cell">CF</th>
                  <th className="px-4 py-3 text-right hidden md:table-cell">Days</th>
                  <th className="px-4 py-3 text-right">Streak</th>
                  <th className="px-4 py-3 text-right hidden lg:table-cell">Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {sorted.map((entry, idx) => {
                  const rank = idx + 1;
                  const isMe = user?.id === entry.user_id;
                  const pct = Math.round((Number(entry.total_solved) / TOTAL_PROBLEMS) * 100);
                  const initials = (entry.display_name || entry.username || 'U')
                    .trim()
                    .slice(0, 2)
                    .toUpperCase();

                  const rankBadge =
                    rank === 1
                      ? 'border-amber-400/50 bg-amber-400/15 text-amber-300'
                      : rank === 2
                        ? 'border-zinc-300/40 bg-zinc-300/10 text-zinc-200'
                        : rank === 3
                          ? 'border-orange-500/40 bg-orange-500/15 text-orange-300'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-500';

                  return (
                    <tr
                      key={entry.user_id}
                      className={`transition ${
                        isMe ? 'bg-emerald-500/5 hover:bg-emerald-500/10' : 'hover:bg-zinc-900/80'
                      }`}
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-md border font-mono text-xs font-semibold ${rankBadge}`}
                        >
                          {rank}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-950 font-mono text-xs font-semibold text-zinc-300">
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-medium text-zinc-100">
                                {entry.display_name}
                              </span>
                              {isMe && (
                                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-medium text-emerald-300">
                                  YOU
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-500">
                              <span>@{entry.username}</span>
                              {entry.cf_handle && (
                                <a
                                  href={`https://codeforces.com/profile/${encodeURIComponent(entry.cf_handle)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-sky-400 hover:underline"
                                >
                                  cf:{entry.cf_handle}
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-mono font-semibold text-emerald-400">
                          {entry.total_solved}
                          <span className="text-xs font-normal text-zinc-600">
                            /{TOTAL_PROBLEMS}
                          </span>
                        </div>
                        <div className="mt-1 ml-auto h-1 w-16 overflow-hidden rounded-full bg-zinc-800">
                          <div
                            className="h-full bg-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-zinc-300 hidden sm:table-cell">
                        {entry.striver_solved}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-sky-400 hidden sm:table-cell">
                        {entry.cf_solved}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-zinc-400 hidden md:table-cell">
                        {entry.days_completed}/{TOTAL_DAYS}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 font-mono text-xs text-orange-400">
                          <Flame className="h-3.5 w-3.5" />
                          {entry.current_streak}d
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[11px] text-zinc-500 hidden lg:table-cell">
                        {formatRelative(entry.last_active)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
