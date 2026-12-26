'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Award, ChevronRight, Flame, Loader2, RefreshCw, Trophy } from 'lucide-react';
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
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-sky-50/70 px-2.5 py-0.5 text-[11px] font-medium text-sky-700">
            <Trophy className="h-3 w-3" />
            Live Rankings
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
            Leaderboard
          </h1>
          <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
            Tap any coder&apos;s name to explore their full progress profile, streak, and activity heatmap.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-full border border-zinc-200/80 bg-zinc-50 p-1 text-xs">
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
                className={`rounded-full px-3 py-1 font-medium transition ${
                  sortBy === key
                    ? 'bg-white text-zinc-950 shadow-sm'
                    : 'text-zinc-500 hover:text-zinc-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            onClick={() => void fetchLeaderboard(true)}
            disabled={loading || !isSupabaseConfigured}
            className="flex h-8 items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3 text-xs font-medium text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-950 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-6 text-center text-sm text-sky-800">
          Connect Supabase environment variables to activate the live leaderboard.
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5 text-sm text-rose-700">
          {error}
        </div>
      ) : loading ? (
        <div className="ethereal-card flex items-center justify-center gap-2 rounded-3xl py-20 text-sm text-zinc-500">
          <Loader2 className="h-4 w-4 animate-spin text-sky-500" />
          Loading rankings...
        </div>
      ) : sorted.length === 0 ? (
        <div className="ethereal-card rounded-3xl p-12 text-center">
          <Award className="mx-auto mb-3 h-8 w-8 text-zinc-300" />
          <p className="text-sm font-semibold text-zinc-900">No challengers yet</p>
          <p className="mt-1 text-xs text-zinc-500">
            Be the first to sign up and log a solved problem.
          </p>
          {!user && (
            <Link
              href="/signup"
              className="mt-5 inline-flex rounded-full bg-zinc-950 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
            >
              Join the challenge
            </Link>
          )}
        </div>
      ) : (
        <div className="ethereal-card overflow-hidden rounded-3xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-200/70 bg-zinc-50/70 text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="w-14 px-4 py-3.5 sm:px-5">Rank</th>
                  <th className="px-4 py-3.5">Coder</th>
                  <th className="px-4 py-3.5 text-right">Solved</th>
                  <th className="hidden px-4 py-3.5 text-right sm:table-cell">Striver</th>
                  <th className="hidden px-4 py-3.5 text-right sm:table-cell">CF</th>
                  <th className="hidden px-4 py-3.5 text-right md:table-cell">Days</th>
                  <th className="px-4 py-3.5 text-right">Streak</th>
                  <th className="hidden px-4 py-3.5 text-right lg:table-cell">Active</th>
                  <th className="w-8 px-2 py-3.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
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
                      ? 'bg-zinc-950 text-white shadow-sm'
                      : rank === 2
                        ? 'bg-sky-100 text-sky-800 border border-sky-200'
                        : rank === 3
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-zinc-100 text-zinc-500';

                  return (
                    <tr
                      key={entry.user_id}
                      className={`group transition ${
                        isMe ? 'bg-sky-50/40 hover:bg-sky-50/70' : 'hover:bg-zinc-50/80'
                      }`}
                    >
                      <td className="px-4 py-3.5 sm:px-5">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-mono text-xs font-semibold ${rankBadge}`}
                        >
                          {rank}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/u/${entry.username}`}
                          className="flex items-center gap-3"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-100 via-white to-emerald-100 font-mono text-xs font-semibold text-zinc-900 ring-1 ring-zinc-200/80 transition group-hover:ring-sky-300">
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-semibold text-zinc-950 decoration-sky-400 underline-offset-2 group-hover:underline">
                                {entry.display_name}
                              </span>
                              {isMe && (
                                <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700">
                                  You
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400">
                              <span>@{entry.username}</span>
                              {entry.cf_handle && (
                                <span className="hidden text-sky-600 sm:inline">
                                  cf:{entry.cf_handle}
                                </span>
                              )}
                            </div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="font-mono font-semibold text-zinc-950">
                          {entry.total_solved}
                          <span className="text-xs font-normal text-zinc-400">
                            /{TOTAL_PROBLEMS}
                          </span>
                        </div>
                        <div className="ml-auto mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-zinc-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-emerald-700 sm:table-cell">
                        {entry.striver_solved}
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-sky-600 sm:table-cell">
                        {entry.cf_solved}
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono text-xs text-zinc-500 md:table-cell">
                        {entry.days_completed}/{TOTAL_DAYS}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-xs font-medium text-emerald-700">
                          <Flame className="h-3 w-3" />
                          {entry.current_streak}d
                        </span>
                      </td>
                      <td className="hidden px-4 py-3.5 text-right font-mono text-[11px] text-zinc-400 lg:table-cell">
                        {formatRelative(entry.last_active)}
                      </td>
                      <td className="px-2 py-3.5 text-right">
                        <Link
                          href={`/u/${entry.username}`}
                          aria-label={`View ${entry.display_name}'s profile`}
                          className="inline-flex text-zinc-300 transition group-hover:translate-x-0.5 group-hover:text-zinc-600"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </Link>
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
