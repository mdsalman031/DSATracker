'use client';

import { Suspense, use, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Flame,
  Loader2,
  NotebookPen,
  Send,
  Trophy,
  Zap,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { SCHEDULE, TOTAL_CF, TOTAL_DAYS, TOTAL_PROBLEMS, TOTAL_STRIVER } from '@/data/schedule';
import { NoteRequest, PublicUserProfileData } from '@/lib/types';

const PROBLEM_LOOKUP = new Map<string, { title: string; dayTitle: string }>();
SCHEDULE.forEach((d) => {
  d.striver.forEach((p) => {
    PROBLEM_LOOKUP.set(p.id, { title: p.title, dayTitle: d.title });
  });
  d.codeforces.forEach((p) => {
    PROBLEM_LOOKUP.set(p.id, {
      title: `Codeforces · ${p.tag} (${p.ratingRange})`,
      dayTitle: d.title,
    });
  });
});

function formatRelative(ts: string | null): string {
  if (!ts) return '—';
  const diffMs = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

function getHeatColor(count: number): string {
  if (count <= 0) return 'bg-zinc-100 border-zinc-200/70';
  if (count <= 2) return 'bg-sky-100 border-sky-200';
  if (count <= 5) return 'bg-sky-300/70 border-sky-300';
  if (count <= 9) return 'bg-emerald-300/80 border-emerald-400/60';
  return 'bg-emerald-500 border-emerald-600/40';
}

export default function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-24 text-sm text-zinc-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
          Loading profile...
        </div>
      }
    >
      <PublicProfileContent params={params} />
    </Suspense>
  );
}

function PublicProfileContent({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  const { user } = useAuth();
  const [data, setData] = useState<PublicUserProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState('');
  const [noteReq, setNoteReq] = useState<NoteRequest | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [todayKey, setTodayKey] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setTodayKey(new Date().toISOString().slice(0, 10));
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadProfile = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      setError('Supabase is not configured.');
      return;
    }

    setError('');
    setNotFound(false);

    const { data: rpcData, error: rpcErr } = await supabase.rpc('get_user_public_profile', {
      target_username: decodeURIComponent(username),
    });

    if (rpcErr) {
      setError(rpcErr.message);
      setLoading(false);
      return;
    }

    if (!rpcData) {
      setNotFound(true);
      setData(null);
      setLoading(false);
      return;
    }

    const parsed = rpcData as PublicUserProfileData;
    setData(parsed);

    if (user && user.id !== parsed.profile.id) {
      const { data: reqData } = await supabase
        .from('note_requests')
        .select('id, requester_id, owner_id, status, created_at, updated_at')
        .eq('requester_id', user.id)
        .eq('owner_id', parsed.profile.id)
        .maybeSingle();
      setNoteReq((reqData as NoteRequest) ?? null);
    } else {
      setNoteReq(null);
    }

    setLoading(false);
  }, [username, user]);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoading(true);
        void loadProfile();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [loadProfile]);

  const handleRequestNotes = async () => {
    if (!user || !supabase || !data) return;
    setRequesting(true);
    try {
      if (noteReq?.status === 'rejected') {
        await supabase.from('note_requests').delete().eq('id', noteReq.id);
      }
      const { data: inserted, error: insErr } = await supabase
        .from('note_requests')
        .insert({
          requester_id: user.id,
          owner_id: data.profile.id,
          status: 'pending',
        })
        .select('id, requester_id, owner_id, status, created_at, updated_at')
        .single();
      if (!insErr && inserted) {
        setNoteReq(inserted as NoteRequest);
      }
    } finally {
      setRequesting(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  // Build 16-week (112-day) activity grid
  const heatmapWeeks = useMemo(() => {
    if (!todayKey) return [];
    const counts = new Map<string, number>();
    (data?.heatmap ?? []).forEach((h) => counts.set(h.date, Number(h.count)));

    const end = new Date(`${todayKey}T00:00:00Z`);
    // Align end to Saturday so columns are Sun–Sat
    const dayOfWeek = end.getUTCDay();
    const totalDays = 16 * 7 - (6 - dayOfWeek);
    const start = new Date(end);
    start.setUTCDate(end.getUTCDate() - (totalDays - 1));

    const weeks: Array<Array<{ date: string; count: number }>> = [];
    let currentWeek: Array<{ date: string; count: number }> = [];

    for (let i = 0; i < totalDays; i += 1) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const key = d.toISOString().slice(0, 10);
      currentWeek.push({ date: key, count: counts.get(key) ?? 0 });
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
    }
    if (currentWeek.length > 0) weeks.push(currentWeek);
    return weeks;
  }, [data?.heatmap, todayKey]);

  const daySolvedMap = useMemo(() => {
    const m = new Map<number, number>();
    (data?.day_progress ?? []).forEach((dp) => m.set(dp.day, Number(dp.solved)));
    return m;
  }, [data?.day_progress]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
        Loading profile...
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to leaderboard
        </Link>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-sm text-rose-700">
          {error}
        </div>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-zinc-200/80 bg-white p-10 text-center shadow-sm">
        <h1 className="text-base font-semibold text-zinc-950">User not found</h1>
        <p className="mt-1 text-xs text-zinc-500">
          We couldn&apos;t find a coder with username <span className="font-mono">@{username}</span>.
        </p>
        <Link
          href="/leaderboard"
          className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-medium text-white hover:bg-zinc-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to leaderboard
        </Link>
      </div>
    );
  }

  const { profile, stats, recent_activity } = data;
  const totalSolved = Number(stats.total_solved);
  const striverSolved = Number(stats.striver_solved);
  const cfSolved = Number(stats.cf_solved);
  const daysDone = Number(stats.days_completed);
  const pct = Math.round((totalSolved / TOTAL_PROBLEMS) * 1000) / 10;
  const initials = (profile.display_name || profile.username).trim().slice(0, 2).toUpperCase();
  const isMe = user?.id === profile.id;

  // Circular progress ring geometry
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (Math.min(100, pct) / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Leaderboard
        </Link>

        <button
          onClick={() => void handleCopyLink()}
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-950"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Link copied' : 'Share profile'}
        </button>
      </div>

      {/* Hero Profile Card */}
      <section className="ethereal-card relative overflow-hidden rounded-3xl p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-sky-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-56 w-56 rounded-full bg-emerald-100/60 blur-3xl" />

        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-4 sm:items-center">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-100 via-white to-emerald-100 font-mono text-xl font-bold text-zinc-950 ring-1 ring-zinc-200/80 sm:h-20 sm:w-20 sm:text-2xl">
              {initials}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
                  {profile.display_name}
                </h1>
                {stats.rank > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-2.5 py-0.5 font-mono text-[11px] font-medium text-white">
                    <Trophy className="h-3 w-3 text-emerald-300" />
                    Rank #{stats.rank}
                  </span>
                )}
                {isMe && (
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                    You
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                <span className="font-mono">@{profile.username}</span>
                {profile.cf_handle && (
                  <a
                    href={`https://codeforces.com/profile/${encodeURIComponent(profile.cf_handle)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-sky-600 hover:underline"
                  >
                    cf:{profile.cf_handle}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <span className="inline-flex items-center gap-1">
                  <CalendarDays className="h-3.5 w-3.5" />
                  Started {profile.start_date}
                </span>
              </div>

              {profile.bio && (
                <p className="max-w-xl pt-1 text-sm leading-relaxed text-zinc-600">
                  {profile.bio}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {isMe ? (
              <Link
                href="/profile"
                className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-xs font-medium text-zinc-800 transition hover:border-zinc-300 hover:bg-zinc-50"
              >
                Edit profile
              </Link>
            ) : user ? (
              <>
                {!noteReq && (
                  <button
                    disabled={requesting}
                    onClick={() => void handleRequestNotes()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Request notes
                  </button>
                )}
                {noteReq?.status === 'pending' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-xs font-medium text-sky-700">
                    <Clock className="h-3.5 w-3.5" />
                    Notes requested
                  </span>
                )}
                {noteReq?.status === 'accepted' && (
                  <Link
                    href="/notes"
                    className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-emerald-500"
                  >
                    <NotebookPen className="h-3.5 w-3.5" />
                    View shared notes
                  </Link>
                )}
                {noteReq?.status === 'rejected' && (
                  <button
                    disabled={requesting}
                    onClick={() => void handleRequestNotes()}
                    className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-white px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 disabled:opacity-60"
                  >
                    Request notes again
                  </button>
                )}
              </>
            ) : null}
          </div>
        </div>
      </section>

      {/* Progress Ring + Breakdown + Key Metrics */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="ethereal-card flex flex-col items-center gap-6 rounded-3xl p-6 sm:flex-row lg:col-span-7">
          {/* Circular Ring */}
          <div className="relative h-36 w-36 shrink-0">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 140 140">
              <defs>
                <linearGradient id="dsaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="10"
              />
              <circle
                cx="70"
                cy="70"
                r={radius}
                fill="none"
                stroke="url(#dsaRingGrad)"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-mono text-2xl font-bold tracking-tight text-zinc-950">
                {totalSolved}
              </span>
              <span className="text-[11px] font-medium text-zinc-400">of {TOTAL_PROBLEMS}</span>
            </div>
          </div>

          {/* Breakdown Bars */}
          <div className="w-full flex-1 space-y-4">
            <ProgressRow
              label="Striver A2Z"
              value={striverSolved}
              total={TOTAL_STRIVER}
              barClass="bg-emerald-500"
              pillClass="bg-emerald-50 text-emerald-700"
            />
            <ProgressRow
              label="Codeforces"
              value={cfSolved}
              total={TOTAL_CF}
              barClass="bg-sky-500"
              pillClass="bg-sky-50 text-sky-700"
            />
            <ProgressRow
              label="Days Completed"
              value={daysDone}
              total={TOTAL_DAYS}
              barClass="bg-zinc-900"
              pillClass="bg-zinc-100 text-zinc-700"
            />
          </div>
        </section>

        {/* Mini Metric Tiles */}
        <section className="grid grid-cols-2 gap-3 lg:col-span-5">
          <MetricTile
            icon={Flame}
            label="Current Streak"
            value={`${stats.current_streak}d`}
            iconTint="bg-emerald-50 text-emerald-600"
          />
          <MetricTile
            icon={Zap}
            label="Max Streak"
            value={`${stats.max_streak}d`}
            iconTint="bg-sky-50 text-sky-600"
          />
          <MetricTile
            icon={CalendarDays}
            label="Active Days"
            value={`${stats.total_active_days}`}
            iconTint="bg-zinc-100 text-zinc-700"
          />
          <MetricTile
            icon={Clock}
            label="Last Active"
            value={formatRelative(stats.last_active)}
            iconTint="bg-zinc-100 text-zinc-700"
          />
        </section>
      </div>

      {/* Activity Heatmap */}
      <section className="ethereal-card rounded-3xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-950">Activity Heatmap</h2>
            <p className="text-xs text-zinc-500">
              {totalSolved} solves across {stats.total_active_days} active{' '}
              {stats.total_active_days === 1 ? 'day' : 'days'} (last 16 weeks)
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
            <span>Less</span>
            <span className="h-3 w-3 rounded-[3px] border border-zinc-200/70 bg-zinc-100" />
            <span className="h-3 w-3 rounded-[3px] border border-sky-200 bg-sky-100" />
            <span className="h-3 w-3 rounded-[3px] border border-sky-300 bg-sky-300/70" />
            <span className="h-3 w-3 rounded-[3px] border border-emerald-400/60 bg-emerald-300/80" />
            <span className="h-3 w-3 rounded-[3px] border border-emerald-600/40 bg-emerald-500" />
            <span>More</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1.5">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1.5">
                {week.map((cell) => (
                  <div
                    key={cell.date}
                    title={`${cell.date}: ${cell.count} solved`}
                    className={`h-3.5 w-3.5 rounded-[4px] border transition sm:h-4 sm:w-4 ${getHeatColor(
                      cell.count
                    )}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 45-Day Mastery + Recent Activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="ethereal-card rounded-3xl p-5 sm:p-6 lg:col-span-5">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-zinc-950">45-Day Mastery</h2>
            <p className="text-xs text-zinc-500">
              {daysDone} of {TOTAL_DAYS} days fully completed
            </p>
          </div>
          <div className="grid grid-cols-9 gap-1.5">
            {SCHEDULE.map((d) => {
              const target = d.striver.length + d.codeforces.length;
              const solved = daySolvedMap.get(d.day) ?? 0;
              const done = solved >= target;
              const started = solved > 0 && !done;
              return (
                <div
                  key={d.day}
                  title={`Day ${d.day}: ${d.title} (${solved}/${target})`}
                  className={`flex h-8 items-center justify-center rounded-lg border font-mono text-[11px] font-medium ${
                    done
                      ? 'border-emerald-300 bg-emerald-500 text-white'
                      : started
                        ? 'border-sky-200 bg-sky-100 text-sky-800'
                        : 'border-zinc-200/70 bg-zinc-50 text-zinc-400'
                  }`}
                >
                  {d.day}
                </div>
              );
            })}
          </div>
        </section>

        <section className="ethereal-card rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-zinc-950">Recent Activity</h2>
            <p className="text-xs text-zinc-500">Latest completed problems</p>
          </div>

          {recent_activity.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-200 py-10 text-center text-xs text-zinc-400">
              No solved problems recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-zinc-100">
              {recent_activity.map((item) => {
                const meta = PROBLEM_LOOKUP.get(item.problem_id);
                return (
                  <div
                    key={`${item.problem_id}-${item.completed_at}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-zinc-900">
                        {meta?.title ?? item.problem_id}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-400">
                        <span className="font-mono">Day {item.day}</span>
                        <span>·</span>
                        <span
                          className={
                            item.source === 'codeforces' ? 'text-sky-600' : 'text-emerald-600'
                          }
                        >
                          {item.source === 'codeforces' ? 'Codeforces' : 'Striver A2Z'}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-zinc-400">
                      {formatRelative(item.completed_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function ProgressRow({
  label,
  value,
  total,
  barClass,
  pillClass,
}: {
  label: string;
  value: number;
  total: number;
  barClass: string;
  pillClass: string;
}) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-zinc-700">{label}</span>
        <span className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-medium ${pillClass}`}>
          {value}/{total}
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${barClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function MetricTile({
  icon: Icon,
  label,
  value,
  iconTint,
}: {
  icon: typeof Flame;
  label: string;
  value: string;
  iconTint: string;
}) {
  return (
    <div className="ethereal-card flex flex-col justify-between rounded-2xl p-4">
      <div className={`flex h-8 w-8 items-center justify-center rounded-xl ${iconTint}`}>
        <Icon className="h-4 w-4" />
      </div>
      <div className="mt-4">
        <div className="text-[11px] font-medium text-zinc-500">{label}</div>
        <div className="mt-0.5 font-mono text-xl font-bold tracking-tight text-zinc-950">
          {value}
        </div>
      </div>
    </div>
  );
}
