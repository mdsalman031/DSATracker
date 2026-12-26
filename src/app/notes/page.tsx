'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Clock,
  ExternalLink,
  Loader2,
  NotebookPen,
  Search,
  Send,
  ShieldCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';
import { SCHEDULE } from '@/data/schedule';
import { NoteRequest, Profile, SharedNote } from '@/lib/types';

type PublicProfile = Pick<Profile, 'id' | 'username' | 'display_name' | 'cf_handle'>;

const PROBLEM_LOOKUP = new Map<
  string,
  { title: string; day: number; dayTitle: string; source: 'striver' | 'codeforces' }
>();
SCHEDULE.forEach((day) => {
  day.striver.forEach((p) => {
    PROBLEM_LOOKUP.set(p.id, {
      title: p.title,
      day: day.day,
      dayTitle: day.title,
      source: 'striver',
    });
  });
  day.codeforces.forEach((p) => {
    PROBLEM_LOOKUP.set(p.id, {
      title: `CF: ${p.tag} (${p.ratingRange})`,
      day: day.day,
      dayTitle: day.title,
      source: 'codeforces',
    });
  });
});

export default function NotesPage() {
  const { user, loading: authLoading } = useAuth();
  const [profiles, setProfiles] = useState<PublicProfile[]>([]);
  const [requests, setRequests] = useState<NoteRequest[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [viewingUser, setViewingUser] = useState<PublicProfile | null>(null);
  const [sharedNotes, setSharedNotes] = useState<SharedNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(false);
  const [notesFilter, setNotesFilter] = useState('');

  const loadData = useCallback(async () => {
    if (!user || !supabase) return;
    setError('');
    const [profRes, reqRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, username, display_name, cf_handle')
        .order('display_name', { ascending: true }),
      supabase
        .from('note_requests')
        .select('id, requester_id, owner_id, status, created_at, updated_at')
        .or(`requester_id.eq.${user.id},owner_id.eq.${user.id}`)
        .order('updated_at', { ascending: false }),
    ]);

    if (profRes.error) {
      setError(profRes.error.message);
    } else {
      setProfiles((profRes.data ?? []) as PublicProfile[]);
    }

    if (reqRes.error) {
      setError(reqRes.error.message);
    } else {
      setRequests((reqRes.data ?? []) as NoteRequest[]);
    }
    setLoadingData(false);
  }, [user]);

  useEffect(() => {
    if (!user || !supabase) return;
    let cancelled = false;
    Promise.resolve().then(() => {
      if (!cancelled) {
        setLoadingData(true);
        void loadData();
      }
    });
    return () => {
      cancelled = true;
    };
  }, [user, loadData]);

  const profileMap = useMemo(() => {
    const m = new Map<string, PublicProfile>();
    profiles.forEach((p) => m.set(p.id, p));
    return m;
  }, [profiles]);

  const outgoingByOwner = useMemo(() => {
    const m = new Map<string, NoteRequest>();
    requests.forEach((r) => {
      if (r.requester_id === user?.id) m.set(r.owner_id, r);
    });
    return m;
  }, [requests, user?.id]);

  const incomingRequests = useMemo(
    () => requests.filter((r) => r.owner_id === user?.id),
    [requests, user?.id]
  );

  const pendingIncomingCount = useMemo(
    () => incomingRequests.filter((r) => r.status === 'pending').length,
    [incomingRequests]
  );

  const otherUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profiles
      .filter((p) => p.id !== user?.id)
      .filter((p) => {
        if (!q) return true;
        return (
          p.username.toLowerCase().includes(q) ||
          p.display_name.toLowerCase().includes(q) ||
          (p.cf_handle ?? '').toLowerCase().includes(q)
        );
      });
  }, [profiles, user?.id, searchQuery]);

  const acceptedFromOthers = useMemo(
    () =>
      requests
        .filter((r) => r.requester_id === user?.id && r.status === 'accepted')
        .map((r) => profileMap.get(r.owner_id))
        .filter((p): p is PublicProfile => Boolean(p)),
    [requests, user?.id, profileMap]
  );

  const sendRequest = async (ownerId: string) => {
    if (!user || !supabase) return;
    setBusyId(ownerId);
    setError('');
    try {
      const existing = outgoingByOwner.get(ownerId);
      if (existing && existing.status === 'rejected') {
        await supabase.from('note_requests').delete().eq('id', existing.id);
      }
      const { error: insertErr } = await supabase.from('note_requests').insert({
        requester_id: user.id,
        owner_id: ownerId,
        status: 'pending',
      });
      if (insertErr) {
        setError(insertErr.message);
        return;
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const respondRequest = async (requestId: string, status: 'accepted' | 'rejected') => {
    if (!supabase) return;
    setBusyId(requestId);
    setError('');
    try {
      const { error: updErr } = await supabase
        .from('note_requests')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', requestId);
      if (updErr) {
        setError(updErr.message);
        return;
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const removeRequest = async (requestId: string, ownerId?: string) => {
    if (!supabase) return;
    setBusyId(requestId);
    setError('');
    try {
      const { error: delErr } = await supabase.from('note_requests').delete().eq('id', requestId);
      if (delErr) {
        setError(delErr.message);
        return;
      }
      if (ownerId && viewingUser?.id === ownerId) {
        setViewingUser(null);
        setSharedNotes([]);
      }
      await loadData();
    } finally {
      setBusyId(null);
    }
  };

  const openNotes = async (target: PublicProfile) => {
    if (!supabase) return;
    setViewingUser(target);
    setNotesFilter('');
    setLoadingNotes(true);
    setError('');
    try {
      const { data, error: rpcErr } = await supabase.rpc('get_shared_notes', {
        target_user_id: target.id,
      });
      if (rpcErr) {
        setError(rpcErr.message);
        setSharedNotes([]);
        return;
      }
      setSharedNotes((data ?? []) as SharedNote[]);
    } finally {
      setLoadingNotes(false);
    }
  };

  const filteredNotesByDay = useMemo(() => {
    const q = notesFilter.trim().toLowerCase();
    const groups = new Map<number, SharedNote[]>();

    sharedNotes.forEach((n) => {
      const meta = PROBLEM_LOOKUP.get(n.problem_id);
      if (q) {
        const hay = `${meta?.title ?? ''} ${meta?.dayTitle ?? ''} day ${n.day} ${n.notes} ${n.cf_problem_name}`.toLowerCase();
        if (!hay.includes(q)) return;
      }
      const list = groups.get(n.day) ?? [];
      list.push(n);
      groups.set(n.day, list);
    });

    return Array.from(groups.entries()).sort((a, b) => a[0] - b[0]);
  }, [sharedNotes, notesFilter]);

  if (authLoading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-zinc-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-zinc-800 bg-zinc-900/50 p-8 text-center">
        <NotebookPen className="mx-auto mb-3 h-8 w-8 text-emerald-400" />
        <h1 className="text-base font-semibold text-zinc-100">Sign in to share & view notes</h1>
        <p className="mt-1 text-xs text-zinc-400">
          Search other coders, request access to their notes, and approve who can view yours.
        </p>
        <Link
          href="/login"
          className="mt-4 inline-flex rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <NotebookPen className="h-5 w-5 text-emerald-400" />
          <h1 className="text-xl font-semibold tracking-tight text-zinc-100 sm:text-2xl">
            Shared Notes
          </h1>
        </div>
        <p className="mt-0.5 text-xs text-zinc-400 sm:text-sm">
          Search users to request access to their problem notes, and manage who can see yours.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {error}
        </div>
      )}

      {/* Shared Notes Viewer Modal/Panel */}
      {viewingUser && (
        <section className="overflow-hidden rounded-xl border border-emerald-500/40 bg-zinc-900/70">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 bg-zinc-950/70 px-4 py-3">
            <div>
              <div className="text-sm font-semibold text-zinc-100">
                {viewingUser.display_name}&apos;s Notes
              </div>
              <div className="font-mono text-[11px] text-zinc-500">
                @{viewingUser.username} · {sharedNotes.length}{' '}
                {sharedNotes.length === 1 ? 'entry' : 'entries'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={notesFilter}
                  onChange={(e) => setNotesFilter(e.target.value)}
                  placeholder="Filter notes..."
                  className="w-40 rounded-lg border border-zinc-800 bg-zinc-900 py-1.5 pl-8 pr-2.5 text-xs text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500/60 sm:w-52"
                />
              </div>
              <button
                onClick={() => {
                  setViewingUser(null);
                  setSharedNotes([]);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-400 transition hover:text-zinc-100"
                title="Close notes viewer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[480px] overflow-y-auto p-4 space-y-4">
            {loadingNotes ? (
              <div className="flex items-center justify-center py-10 text-sm text-zinc-400">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading notes...
              </div>
            ) : filteredNotesByDay.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">
                {sharedNotes.length === 0
                  ? `${viewingUser.display_name} hasn't added any notes yet.`
                  : 'No notes match your filter.'}
              </div>
            ) : (
              filteredNotesByDay.map(([day, items]) => {
                const dayTitle = SCHEDULE[day - 1]?.title ?? '';
                return (
                  <div key={day} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded border border-zinc-700 bg-zinc-800 px-2 py-0.5 font-mono text-[10px] font-semibold text-zinc-300">
                        DAY {String(day).padStart(2, '0')}
                      </span>
                      <span className="text-xs font-medium text-zinc-400">{dayTitle}</span>
                    </div>
                    <div className="space-y-2">
                      {items.map((note) => {
                        const meta = PROBLEM_LOOKUP.get(note.problem_id);
                        return (
                          <div
                            key={note.problem_id}
                            className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs font-semibold text-zinc-200">
                                {meta?.title ?? note.problem_id}
                              </div>
                              <span
                                className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                  note.source === 'codeforces'
                                    ? 'bg-sky-500/10 text-sky-300'
                                    : 'bg-emerald-500/10 text-emerald-300'
                                }`}
                              >
                                {note.source === 'codeforces' ? 'Codeforces' : 'Striver'}
                              </span>
                            </div>

                            {note.cf_problem_name && (
                              <div className="mt-1.5 text-xs text-sky-300">
                                {note.cf_problem_url ? (
                                  <a
                                    href={note.cf_problem_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 hover:underline"
                                  >
                                    {note.cf_problem_name}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                ) : (
                                  note.cf_problem_name
                                )}
                              </div>
                            )}

                            {note.notes && (
                              <p className="mt-2 whitespace-pre-wrap rounded bg-zinc-900/80 px-2.5 py-2 text-xs leading-relaxed text-zinc-300">
                                {note.notes}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Search Users & Request Access */}
        <section className="space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <Users className="h-4 w-4 text-zinc-400" />
                Find Users
              </h2>
              {loadingData && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-500" />}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, username, or CF handle..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 py-2 pl-9 pr-3 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-emerald-500/60"
              />
            </div>

            <div className="divide-y divide-zinc-800/70 rounded-lg border border-zinc-800/70 bg-zinc-950/60">
              {otherUsers.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-zinc-500">
                  No other users found.
                </div>
              ) : (
                otherUsers.map((p) => {
                  const req = outgoingByOwner.get(p.id);
                  const isBusy = busyId === p.id || busyId === req?.id;

                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-zinc-100">
                          {p.display_name}
                        </div>
                        <div className="truncate font-mono text-[11px] text-zinc-500">
                          @{p.username}
                          {p.cf_handle ? ` · cf:${p.cf_handle}` : ''}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {!req && (
                          <button
                            disabled={isBusy}
                            onClick={() => void sendRequest(p.id)}
                            className="flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
                          >
                            <Send className="h-3 w-3" />
                            Request
                          </button>
                        )}

                        {req?.status === 'pending' && (
                          <>
                            <span className="flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-300">
                              <Clock className="h-3 w-3" />
                              Pending
                            </span>
                            <button
                              disabled={isBusy}
                              onClick={() => void removeRequest(req.id)}
                              title="Cancel request"
                              className="rounded-md border border-zinc-800 bg-zinc-900 p-1.5 text-zinc-400 hover:text-zinc-200 disabled:opacity-60"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </>
                        )}

                        {req?.status === 'accepted' && (
                          <button
                            onClick={() => void openNotes(p)}
                            className="flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
                          >
                            <NotebookPen className="h-3.5 w-3.5" />
                            View notes
                          </button>
                        )}

                        {req?.status === 'rejected' && (
                          <button
                            disabled={isBusy}
                            onClick={() => void sendRequest(p.id)}
                            className="rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-60"
                          >
                            Request again
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick list of users whose notes I can view */}
          {acceptedFromOthers.length > 0 && (
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-2.5">
              <h2 className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                Accepted Access ({acceptedFromOthers.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {acceptedFromOthers.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => void openNotes(p)}
                    className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/20"
                  >
                    <NotebookPen className="h-3.5 w-3.5" />
                    {p.display_name} (@{p.username})
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right: Incoming Requests */}
        <section className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-4 space-y-3 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
              <ShieldCheck className="h-4 w-4 text-zinc-400" />
              Requests for My Notes
            </h2>
            {pendingIncomingCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-300">
                {pendingIncomingCount} pending
              </span>
            )}
          </div>

          <div className="divide-y divide-zinc-800/70 rounded-lg border border-zinc-800/70 bg-zinc-950/60">
            {incomingRequests.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-zinc-500">
                No one has requested access to your notes yet.
              </div>
            ) : (
              incomingRequests.map((req) => {
                const requester = profileMap.get(req.requester_id);
                const isBusy = busyId === req.id;

                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-zinc-100">
                        {requester?.display_name ?? 'User'}
                      </div>
                      <div className="truncate font-mono text-[11px] text-zinc-500">
                        @{requester?.username ?? req.requester_id.slice(0, 8)} ·{' '}
                        <span
                          className={
                            req.status === 'accepted'
                              ? 'text-emerald-400'
                              : req.status === 'pending'
                                ? 'text-amber-400'
                                : 'text-zinc-500'
                          }
                        >
                          {req.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {req.status === 'pending' && (
                        <>
                          <button
                            disabled={isBusy}
                            onClick={() => void respondRequest(req.id, 'accepted')}
                            className="flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            disabled={isBusy}
                            onClick={() => void respondRequest(req.id, 'rejected')}
                            className="flex items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-60"
                          >
                            <X className="h-3.5 w-3.5" />
                            Decline
                          </button>
                        </>
                      )}

                      {req.status === 'accepted' && (
                        <button
                          disabled={isBusy}
                          onClick={() => void removeRequest(req.id)}
                          className="flex items-center gap-1 rounded-md border border-red-500/30 bg-red-500/10 px-2.5 py-1.5 text-xs text-red-300 transition hover:bg-red-500/20 disabled:opacity-60"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      )}

                      {req.status === 'rejected' && (
                        <button
                          disabled={isBusy}
                          onClick={() => void respondRequest(req.id, 'accepted')}
                          className="rounded-md border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-60"
                        >
                          Approve
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
