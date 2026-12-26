'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Info,
  Link2,
  Loader2,
  NotebookPen,
  Search,
  Trophy,
  X,
} from 'lucide-react';
import {
  SCHEDULE,
  TOTAL_CF,
  TOTAL_DAYS,
  TOTAL_PROBLEMS,
  TOTAL_STRIVER,
} from '@/data/schedule';
import { useAuth } from './AuthProvider';
import { supabase } from '@/lib/supabase';
import { ProgressRecord } from '@/lib/types';

const LOCAL_STORAGE_KEY = 'dsa45_guest_progress_v1';

function computeStreak(progressMap: Record<string, ProgressRecord>): number {
  const dates = new Set<string>();
  Object.values(progressMap).forEach((rec) => {
    if (rec.completed && rec.completed_at) {
      dates.add(rec.completed_at.slice(0, 10));
    }
  });
  if (dates.size === 0) return 0;

  const today = new Date();
  const toKey = (d: Date) => d.toISOString().slice(0, 10);

  const cursor = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  if (!dates.has(toKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!dates.has(toKey(cursor))) return 0;
  }

  let streak = 0;
  while (dates.has(toKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function TrackerDashboard() {
  const { user, profile, loading: authLoading, isConfigured } = useAuth();
  const [progress, setProgress] = useState<Record<string, ProgressRecord>>({});
  const [loadingProgress, setLoadingProgress] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [myRank, setMyRank] = useState<number | null>(null);

  const [expandedDays, setExpandedDays] = useState<Record<number, boolean>>({ 1: true });
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'remaining' | 'completed'>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'striver' | 'codeforces'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftUrl, setDraftUrl] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [mountTime, setMountTime] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) setMountTime(Date.now());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (authLoading) return;

    let cancelled = false;

    if (!user || !supabase) {
      Promise.resolve().then(() => {
        if (cancelled) return;
        try {
          const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
          setProgress(raw ? JSON.parse(raw) : {});
        } catch {
          setProgress({});
        }
        setMyRank(null);
      });
      return () => {
        cancelled = true;
      };
    }

    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingProgress(true);
        setSyncError('');
      }
    });

    Promise.all([
      supabase
        .from('user_progress')
        .select('problem_id, day, source, completed, completed_at, cf_problem_name, cf_problem_url, notes')
        .eq('user_id', user.id),
      supabase.rpc('get_leaderboard'),
    ])
      .then(([progRes, lbRes]) => {
        if (cancelled) return;
        if (progRes.error) {
          setSyncError(progRes.error.message);
        } else {
          const map: Record<string, ProgressRecord> = {};
          (progRes.data ?? []).forEach((row) => {
            map[row.problem_id] = {
              problem_id: row.problem_id,
              day: row.day,
              source: row.source,
              completed: Boolean(row.completed),
              completed_at: row.completed_at,
              cf_problem_name: row.cf_problem_name ?? '',
              cf_problem_url: row.cf_problem_url ?? '',
              notes: row.notes ?? '',
            };
          });
          setProgress(map);
        }

        if (!lbRes.error && Array.isArray(lbRes.data)) {
          const idx = lbRes.data.findIndex((r: { user_id: string }) => r.user_id === user.id);
          setMyRank(idx >= 0 ? idx + 1 : null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProgress(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, authLoading]);

  const persistGuest = (next: Record<string, ProgressRecord>) => {
    try {
      window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const upsertRecord = useCallback(
    async (record: ProgressRecord) => {
      setSyncError('');
      setProgress((prev) => {
        const next = { ...prev, [record.problem_id]: record };
        if (!user || !supabase) persistGuest(next);
        return next;
      });

      if (user && supabase) {
        const { error } = await supabase.from('user_progress').upsert(
          {
            user_id: user.id,
            problem_id: record.problem_id,
            day: record.day,
            source: record.source,
            completed: record.completed,
            completed_at: record.completed_at,
            cf_problem_name: record.cf_problem_name,
            cf_problem_url: record.cf_problem_url,
            notes: record.notes,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,problem_id' }
        );
        if (error) {
          setSyncError(`Failed to save: ${error.message}`);
        }
      }
    },
    [user]
  );

  const toggleProblem = (id: string, day: number, source: 'striver' | 'codeforces') => {
    const existing = progress[id];
    const nextCompleted = !existing?.completed;
    const record: ProgressRecord = {
      problem_id: id,
      day,
      source,
      completed: nextCompleted,
      completed_at: nextCompleted ? new Date().toISOString() : null,
      cf_problem_name: existing?.cf_problem_name ?? '',
      cf_problem_url: existing?.cf_problem_url ?? '',
      notes: existing?.notes ?? '',
    };
    void upsertRecord(record);
  };

  const openEditor = (id: string) => {
    if (editingId === id) {
      setEditingId(null);
      return;
    }
    const existing = progress[id];
    setEditingId(id);
    setDraftName(existing?.cf_problem_name ?? '');
    setDraftUrl(existing?.cf_problem_url ?? '');
    setDraftNotes(existing?.notes ?? '');
  };

  const saveEditor = async (id: string, day: number, source: 'striver' | 'codeforces') => {
    setSavingId(id);
    const existing = progress[id];
    const record: ProgressRecord = {
      problem_id: id,
      day,
      source,
      completed: existing?.completed ?? false,
      completed_at: existing?.completed_at ?? null,
      cf_problem_name: draftName.trim(),
      cf_problem_url: draftUrl.trim(),
      notes: draftNotes.trim(),
    };
    await upsertRecord(record);
    setSavingId(null);
    setEditingId(null);
  };

  const stats = useMemo(() => {
    let striverDone = 0;
    let cfDone = 0;
    let daysCompleted = 0;
    const dayCounts: Record<number, { done: number; total: number }> = {};

    SCHEDULE.forEach((d) => {
      let done = 0;
      d.striver.forEach((p) => {
        if (progress[p.id]?.completed) {
          striverDone += 1;
          done += 1;
        }
      });
      d.codeforces.forEach((p) => {
        if (progress[p.id]?.completed) {
          cfDone += 1;
          done += 1;
        }
      });
      const total = d.striver.length + d.codeforces.length;
      dayCounts[d.day] = { done, total };
      if (done === total) daysCompleted += 1;
    });

    const totalDone = striverDone + cfDone;
    const pct = TOTAL_PROBLEMS > 0 ? Math.round((totalDone / TOTAL_PROBLEMS) * 1000) / 10 : 0;
    const streak = computeStreak(progress);

    return { striverDone, cfDone, totalDone, pct, daysCompleted, streak, dayCounts };
  }, [progress]);

  const scheduleDayNumber = useMemo(() => {
    const startDateStr = profile?.start_date;
    if (!startDateStr || mountTime === null) return null;
    const start = new Date(`${startDateStr}T00:00:00Z`).getTime();
    const diffDays = Math.floor((mountTime - start) / 86_400_000) + 1;
    if (diffDays < 1) return 1;
    if (diffDays > TOTAL_DAYS) return TOTAL_DAYS;
    return diffDays;
  }, [profile, mountTime]);

  const filteredDays = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SCHEDULE.map((day) => {
      const dayMatchesQuery =
        !q || `day ${day.day}`.includes(q) || day.title.toLowerCase().includes(q);

      const striver =
        sourceFilter === 'codeforces'
          ? []
          : day.striver.filter((p) => {
              const done = Boolean(progress[p.id]?.completed);
              if (statusFilter === 'completed' && !done) return false;
              if (statusFilter === 'remaining' && done) return false;
              if (q && !dayMatchesQuery && !p.title.toLowerCase().includes(q)) return false;
              return true;
            });

      const codeforces =
        sourceFilter === 'striver'
          ? []
          : day.codeforces.filter((p) => {
              const rec = progress[p.id];
              const done = Boolean(rec?.completed);
              if (statusFilter === 'completed' && !done) return false;
              if (statusFilter === 'remaining' && done) return false;
              if (
                q &&
                !dayMatchesQuery &&
                !p.tag.toLowerCase().includes(q) &&
                !p.ratingRange.includes(q) &&
                !(rec?.cf_problem_name ?? '').toLowerCase().includes(q)
              ) {
                return false;
              }
              return true;
            });

      return { day, striver, codeforces };
    }).filter((item) => item.striver.length > 0 || item.codeforces.length > 0);
  }, [searchQuery, statusFilter, sourceFilter, progress]);

  const jumpToDay = (dayNum: number) => {
    setExpandedDays((prev) => ({ ...prev, [dayNum]: true }));
    requestAnimationFrame(() => {
      const el = document.getElementById(`day-${dayNum}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const toggleDay = (dayNum: number) => {
    setExpandedDays((prev) => ({ ...prev, [dayNum]: !prev[dayNum] }));
  };

  const setAllExpanded = (expanded: boolean) => {
    const next: Record<number, boolean> = {};
    SCHEDULE.forEach((d) => {
      next[d.day] = expanded;
    });
    setExpandedDays(next);
  };

  return (
    <div className="space-y-8">
      {/* Guest Banner */}
      {!authLoading && !user && (
        <div className="ethereal-card flex flex-col items-start justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-zinc-950">
              {isConfigured
                ? 'Sign in to sync your progress & join the leaderboard'
                : 'Local preview mode'}
            </div>
            <p className="text-xs text-zinc-500">
              {isConfigured
                ? 'Track your 45-day streak across devices, share notes, and climb live rankings.'
                : 'Progress is saved in this browser until Supabase is connected.'}
            </p>
          </div>
          {isConfigured && (
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/login"
                className="rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 hover:text-zinc-950"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800"
              >
                Get started
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}

      {syncError && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs text-rose-700">
          {syncError}
        </div>
      )}

      {/* Hero Heading & Stats */}
      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                45-Day Study Plan
              </span>
              {scheduleDayNumber && (
                <button
                  onClick={() => jumpToDay(scheduleDayNumber)}
                  className="inline-flex items-center gap-1 rounded-full border border-sky-200/80 bg-sky-50/70 px-2.5 py-0.5 font-mono text-[11px] font-medium text-sky-700 transition hover:bg-sky-100"
                >
                  Today: Day {scheduleDayNumber}
                </button>
              )}
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
              Striver A2Z &amp; Codeforces
            </h1>
            <p className="text-xs text-zinc-500 sm:text-sm">
              423 unique problems and 90 tag-based Codeforces slots, thoughtfully paced over 45 days.
            </p>
          </div>

          <div className="flex items-center gap-2">
            {loadingProgress && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] text-zinc-500">
                <Loader2 className="h-3 w-3 animate-spin" />
                Syncing
              </span>
            )}
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-[0_1px_2px_rgba(9,9,11,0.04)] transition hover:border-zinc-300 hover:text-zinc-950"
            >
              <Trophy className="h-3.5 w-3.5 text-sky-600" />
              <span>{myRank ? `Rank #${myRank}` : 'Leaderboard'}</span>
            </Link>
          </div>
        </div>

        {/* Stat Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <StatCard
            label="Solved"
            value={`${stats.totalDone}`}
            sub={`/ ${TOTAL_PROBLEMS}`}
            accent="text-zinc-950"
          />
          <StatCard
            label="Striver A2Z"
            value={`${stats.striverDone}`}
            sub={`/ ${TOTAL_STRIVER}`}
            accent="text-emerald-600"
          />
          <StatCard
            label="Codeforces"
            value={`${stats.cfDone}`}
            sub={`/ ${TOTAL_CF}`}
            accent="text-sky-600"
          />
          <StatCard
            label="Days Done"
            value={`${stats.daysCompleted}`}
            sub={`/ ${TOTAL_DAYS}`}
            accent="text-zinc-950"
          />
          <StatCard
            label="Streak"
            value={`${stats.streak}`}
            sub={stats.streak === 1 ? 'day' : 'days'}
            accent="text-emerald-600"
            className="col-span-2 sm:col-span-1"
          />
        </div>

        {/* Minimal Dual Progress Bar */}
        <div className="ethereal-card rounded-2xl p-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-600">Overall Progress</span>
            <span className="font-mono font-semibold text-zinc-950">{stats.pct}%</span>
          </div>
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-100">
            <div
              className="h-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${(stats.striverDone / TOTAL_PROBLEMS) * 100}%` }}
              title={`Striver: ${stats.striverDone}`}
            />
            <div
              className="h-full bg-sky-400 transition-all duration-300"
              style={{ width: `${(stats.cfDone / TOTAL_PROBLEMS) * 100}%` }}
              title={`Codeforces: ${stats.cfDone}`}
            />
          </div>
          <div className="mt-2.5 flex items-center gap-4 text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Striver A2Z
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-sky-400" />
              Codeforces
            </span>
          </div>
        </div>
      </section>

      {/* 45-Day Roadmap Grid */}
      <section className="ethereal-card rounded-3xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
            45-Day Roadmap
          </h2>
          <div className="flex items-center gap-3 text-[11px] text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[4px] bg-emerald-500" />
              Done
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[4px] border border-sky-200 bg-sky-100" />
              In progress
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="h-2.5 w-2.5 rounded-[4px] border border-zinc-200 bg-zinc-50" />
              Todo
            </span>
          </div>
        </div>
        <div className="grid grid-cols-9 gap-1.5 sm:grid-cols-15">
          {SCHEDULE.map((d) => {
            const c = stats.dayCounts[d.day];
            const isComplete = c.done === c.total;
            const isStarted = c.done > 0 && !isComplete;
            const isTarget = scheduleDayNumber === d.day;

            return (
              <button
                key={d.day}
                onClick={() => jumpToDay(d.day)}
                title={`Day ${d.day}: ${d.title} (${c.done}/${c.total})`}
                className={`flex h-8 items-center justify-center rounded-lg border font-mono text-[11px] font-medium transition hover:scale-[1.06] ${
                  isComplete
                    ? 'border-emerald-500 bg-emerald-500 text-white'
                    : isStarted
                      ? 'border-sky-200 bg-sky-100 text-sky-800'
                      : 'border-zinc-200/80 bg-zinc-50/70 text-zinc-500 hover:border-zinc-300 hover:bg-white hover:text-zinc-950'
                } ${isTarget ? 'ring-2 ring-zinc-950 ring-offset-1' : ''}`}
              >
                {d.day}
              </button>
            );
          })}
        </div>
      </section>

      {/* Search & Filter Bar */}
      <section className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search problem, topic, or CF tag..."
            className="w-full rounded-full border border-zinc-200/80 bg-white py-2 pl-10 pr-8 text-sm text-zinc-900 placeholder-zinc-400 shadow-[0_1px_2px_rgba(9,9,11,0.03)] outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'remaining' | 'completed')}
            className="rounded-full border border-zinc-200/80 bg-white px-3 py-2 text-xs font-medium text-zinc-700 outline-none focus:border-sky-400"
          >
            <option value="all">All status</option>
            <option value="remaining">Remaining</option>
            <option value="completed">Completed</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as 'all' | 'striver' | 'codeforces')}
            className="rounded-full border border-zinc-200/80 bg-white px-3 py-2 text-xs font-medium text-zinc-700 outline-none focus:border-sky-400"
          >
            <option value="all">All sources</option>
            <option value="striver">Striver A2Z</option>
            <option value="codeforces">Codeforces</option>
          </select>

          <button
            onClick={() => setAllExpanded(true)}
            className="rounded-full border border-zinc-200/80 bg-white px-3 py-2 text-xs font-medium text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-900"
          >
            Expand all
          </button>
          <button
            onClick={() => setAllExpanded(false)}
            className="rounded-full border border-zinc-200/80 bg-white px-3 py-2 text-xs font-medium text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-900"
          >
            Collapse all
          </button>
        </div>
      </section>

      {/* Day Accordions */}
      <section className="space-y-3">
        {filteredDays.length === 0 ? (
          <div className="ethereal-card rounded-3xl p-12 text-center text-sm text-zinc-500">
            No problems match your current search or filter.
          </div>
        ) : (
          filteredDays.map(({ day, striver, codeforces }) => {
            const c = stats.dayCounts[day.day];
            const isComplete = c.done === c.total;
            const autoExpand = Boolean(searchQuery.trim()) || statusFilter !== 'all';
            const isOpen = autoExpand ? true : Boolean(expandedDays[day.day]);

            return (
              <div
                key={day.day}
                id={`day-${day.day}`}
                className={`ethereal-card scroll-mt-24 overflow-hidden rounded-2xl transition ${
                  isComplete ? '!border-emerald-200/90' : ''
                }`}
              >
                <button
                  onClick={() => toggleDay(day.day)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-zinc-50/70 sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="text-zinc-400">
                      {isOpen ? (
                        <ChevronDown className="h-4 w-4" />
                      ) : (
                        <ChevronRight className="h-4 w-4" />
                      )}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                        isComplete
                          ? 'bg-emerald-500 text-white'
                          : 'bg-zinc-100 text-zinc-700'
                      }`}
                    >
                      Day {day.day}
                    </span>
                    <span className="truncate text-sm font-semibold text-zinc-950 sm:text-base">
                      {day.title}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-3">
                    <div className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-zinc-100 sm:block">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isComplete ? 'bg-emerald-500' : 'bg-sky-400'
                        }`}
                        style={{ width: `${(c.done / c.total) * 100}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono text-xs font-semibold ${
                        isComplete ? 'text-emerald-600' : 'text-zinc-500'
                      }`}
                    >
                      {c.done}/{c.total}
                    </span>
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-zinc-100 bg-zinc-50/30 px-4 pb-5 pt-4 sm:px-5">
                    {day.note && (
                      <div className="flex items-start gap-2 rounded-xl border border-sky-200/70 bg-sky-50/60 px-3 py-2 text-xs text-sky-800">
                        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
                        <span>{day.note}</span>
                      </div>
                    )}

                    {/* Part A: Striver A2Z */}
                    {striver.length > 0 && (
                      <div>
                        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Part A · Striver A2Z ({striver.length})
                        </h3>
                        <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200/70 bg-white">
                          {striver.map((p) => {
                            const rec = progress[p.id];
                            const checked = Boolean(rec?.completed);
                            const isEditing = editingId === p.id;
                            const searchUrl = `https://www.google.com/search?q=${encodeURIComponent(
                              `site:takeuforward.org ${p.title}`
                            )}`;

                            return (
                              <div key={p.id} className="px-3.5 py-2.5 sm:px-4">
                                <div className="flex items-start gap-3">
                                  <button
                                    type="button"
                                    onClick={() => toggleProblem(p.id, day.day, 'striver')}
                                    aria-label={`Mark ${p.title} as ${checked ? 'incomplete' : 'complete'}`}
                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                                      checked
                                        ? 'border-emerald-500 bg-emerald-500 text-white'
                                        : 'border-zinc-300 bg-white hover:border-emerald-400'
                                    }`}
                                  >
                                    {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                  </button>

                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <button
                                        type="button"
                                        onClick={() => toggleProblem(p.id, day.day, 'striver')}
                                        className={`text-left text-sm transition ${
                                          checked
                                            ? 'text-zinc-400 line-through'
                                            : 'text-zinc-800 hover:text-zinc-950'
                                        }`}
                                      >
                                        <span className="mr-2 font-mono text-xs text-zinc-400">
                                          {p.index}.
                                        </span>
                                        {p.title}
                                      </button>

                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => openEditor(p.id)}
                                          title="Add note"
                                          className={`flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition ${
                                            rec?.notes
                                              ? 'bg-emerald-50 text-emerald-700'
                                              : 'text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700'
                                          }`}
                                        >
                                          <NotebookPen className="h-3.5 w-3.5" />
                                          {rec?.notes && <span className="hidden sm:inline">Note</span>}
                                        </button>
                                        <a
                                          href={searchUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          title="Find on takeuforward.org"
                                          className="flex items-center rounded-full p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-800"
                                        >
                                          <ExternalLink className="h-3.5 w-3.5" />
                                        </a>
                                      </div>
                                    </div>

                                    {rec?.notes && !isEditing && (
                                      <p className="mt-1.5 whitespace-pre-wrap rounded-xl border border-emerald-100 bg-emerald-50/40 px-3 py-2 text-xs leading-relaxed text-zinc-700">
                                        {rec.notes}
                                      </p>
                                    )}

                                    {isEditing && (
                                      <div className="mt-2 space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3">
                                        <textarea
                                          rows={2}
                                          value={draftNotes}
                                          onChange={(e) => setDraftNotes(e.target.value)}
                                          placeholder="Approach, time complexity, edge cases, or solution link..."
                                          className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder-zinc-400 outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100"
                                        />
                                        <div className="flex justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setEditingId(null)}
                                            className="rounded-full px-3 py-1 text-xs font-medium text-zinc-500 hover:text-zinc-800"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            disabled={savingId === p.id}
                                            onClick={() => saveEditor(p.id, day.day, 'striver')}
                                            className="rounded-full bg-zinc-950 px-3.5 py-1 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
                                          >
                                            {savingId === p.id ? 'Saving...' : 'Save note'}
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Part B: Codeforces */}
                    {codeforces.length > 0 && (
                      <div>
                        <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Part B · Codeforces ({codeforces.length})
                        </h3>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          {codeforces.map((p) => {
                            const rec = progress[p.id];
                            const checked = Boolean(rec?.completed);
                            const isEditing = editingId === p.id;

                            return (
                              <div
                                key={p.id}
                                className={`rounded-2xl border p-3.5 transition ${
                                  checked
                                    ? 'border-sky-200 bg-sky-50/40'
                                    : 'border-zinc-200/70 bg-white'
                                }`}
                              >
                                <div className="flex items-start gap-2.5">
                                  <button
                                    type="button"
                                    onClick={() => toggleProblem(p.id, day.day, 'codeforces')}
                                    aria-label={`Mark Codeforces slot ${p.tag} as ${checked ? 'incomplete' : 'complete'}`}
                                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                                      checked
                                        ? 'border-sky-500 bg-sky-500 text-white'
                                        : 'border-zinc-300 bg-white hover:border-sky-400'
                                    }`}
                                  >
                                    {checked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                                  </button>

                                  <div className="min-w-0 flex-1 space-y-2">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-[11px] font-medium text-zinc-800">
                                        {p.tag}
                                      </span>
                                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-sky-700 ring-1 ring-sky-200/70">
                                        {p.ratingRange}
                                      </span>
                                    </div>

                                    {rec?.cf_problem_name && !isEditing && (
                                      <div className="flex items-center gap-1.5 text-xs text-zinc-700">
                                        <Link2 className="h-3.5 w-3.5 shrink-0 text-sky-500" />
                                        {rec.cf_problem_url ? (
                                          <a
                                            href={rec.cf_problem_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="truncate text-sky-700 underline decoration-sky-300 hover:text-sky-900"
                                          >
                                            {rec.cf_problem_name}
                                          </a>
                                        ) : (
                                          <span className="truncate">{rec.cf_problem_name}</span>
                                        )}
                                      </div>
                                    )}

                                    {!isEditing ? (
                                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                        <a
                                          href={p.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 hover:text-sky-800"
                                        >
                                          Open CF filter
                                          <ExternalLink className="h-3 w-3" />
                                        </a>
                                        <span className="text-zinc-300">·</span>
                                        <button
                                          type="button"
                                          onClick={() => openEditor(p.id)}
                                          className="text-[11px] font-medium text-zinc-500 hover:text-zinc-900"
                                        >
                                          {rec?.cf_problem_name ? 'Edit log' : 'Log problem'}
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-2.5">
                                        <input
                                          type="text"
                                          value={draftName}
                                          onChange={(e) => setDraftName(e.target.value)}
                                          placeholder="e.g. 4A - Watermelon"
                                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder-zinc-400 outline-none focus:border-sky-400"
                                        />
                                        <input
                                          type="url"
                                          value={draftUrl}
                                          onChange={(e) => setDraftUrl(e.target.value)}
                                          placeholder="Problem URL (optional)"
                                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder-zinc-400 outline-none focus:border-sky-400"
                                        />
                                        <textarea
                                          rows={2}
                                          value={draftNotes}
                                          onChange={(e) => setDraftNotes(e.target.value)}
                                          placeholder="Notes (optional)"
                                          className="w-full rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs text-zinc-900 placeholder-zinc-400 outline-none focus:border-sky-400"
                                        />
                                        <div className="flex justify-end gap-2">
                                          <button
                                            type="button"
                                            onClick={() => setEditingId(null)}
                                            className="rounded-full px-2.5 py-1 text-xs text-zinc-500 hover:text-zinc-800"
                                          >
                                            Cancel
                                          </button>
                                          <button
                                            type="button"
                                            disabled={savingId === p.id}
                                            onClick={() => saveEditor(p.id, day.day, 'codeforces')}
                                            className="rounded-full bg-zinc-950 px-3 py-1 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
                                          >
                                            {savingId === p.id ? 'Saving...' : 'Save'}
                                          </button>
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent,
  className = '',
}: {
  label: string;
  value: string;
  sub: string;
  accent: string;
  className?: string;
}) {
  return (
    <div className={`ethereal-card rounded-2xl p-4 ${className}`}>
      <div className="text-[11px] font-medium text-zinc-500">{label}</div>
      <div className="mt-1.5 flex items-baseline gap-1.5">
        <span className={`font-mono text-2xl font-bold tracking-tight ${accent}`}>{value}</span>
        <span className="font-mono text-xs text-zinc-400">{sub}</span>
      </div>
    </div>
  );
}
