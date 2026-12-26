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
  const { user, loading: authLoading, refreshPendingRequests } = useAuth();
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
    void refreshPendingRequests();
  }, [user, refreshPendingRequests]);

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
      <div className="flex items-center justify-center py-20 text-sm text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
        Loading...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="ethereal-card mx-auto max-w-md rounded-3xl p-10 text-center">
        <NotebookPen className="mx-auto mb-3 h-8 w-8 text-emerald-500" />
        <h1 className="text-base font-semibold text-zinc-950">Sign in to share &amp; view notes</h1>
        <p className="mt-1 text-xs text-zinc-500">
          Search other coders, request access to their notes, and approve who can view yours.
        </p>
        <Link
          href="/login"
          className="mt-5 inline-flex rounded-full bg-zinc-950 px-4 py-2 text-xs font-medium text-white transition hover:bg-zinc-800"
        >
          Sign in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
          <NotebookPen className="h-3 w-3" />
          Private Sharing
        </div>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 sm:text-3xl">
          Shared Notes
        </h1>
        <p className="mt-1 text-xs text-zinc-500 sm:text-sm">
          Request access to read another coder&apos;s notes, and approve or revoke who can read yours.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 px-4 py-3 text-xs text-rose-700">
          {error}
        </div>
      )}

      {/* Shared Notes Viewer */}
      {viewingUser && (
        <section className="ethereal-card overflow-hidden rounded-3xl !border-emerald-200">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 bg-emerald-50/40 px-5 py-3.5">
            <div>
              <div className="text-sm font-semibold text-zinc-950">
                {viewingUser.display_name}&apos;s Notes
              </div>
              <div className="font-mono text-[11px] text-zinc-500">
                @{viewingUser.username} · {sharedNotes.length}{' '}
                {sharedNotes.length === 1 ? 'entry' : 'entries'}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                <input
                  type="text"
                  value={notesFilter}
                  onChange={(e) => setNotesFilter(e.target.value)}
                  placeholder="Filter notes..."
                  className="w-40 rounded-full border border-zinc-200 bg-white py-1.5 pl-8 pr-3 text-xs text-zinc-900 placeholder-zinc-400 outline-none focus:border-emerald-400 sm:w-52"
                />
              </div>
              <button
                onClick={() => {
                  setViewingUser(null);
                  setSharedNotes([]);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition hover:text-zinc-950"
                title="Close notes viewer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[480px] space-y-4 overflow-y-auto p-5">
            {loadingNotes ? (
              <div className="flex items-center justify-center py-10 text-sm text-zinc-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-emerald-500" />
                Loading notes...
              </div>
            ) : filteredNotesByDay.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-400">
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
                      <span className="rounded-full bg-zinc-950 px-2.5 py-0.5 font-mono text-[10px] font-medium text-white">
                        Day {day}
                      </span>
                      <span className="text-xs font-medium text-zinc-500">{dayTitle}</span>
                    </div>
                    <div className="space-y-2">
                      {items.map((note) => {
                        const meta = PROBLEM_LOOKUP.get(note.problem_id);
                        return (
                          <div
                            key={note.problem_id}
                            className="rounded-2xl border border-zinc-200/70 bg-white p-3.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs font-semibold text-zinc-900">
                                {meta?.title ?? note.problem_id}
                              </div>
                              <span
                                className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-medium ${
                                  note.source === 'codeforces'
                                    ? 'bg-sky-50 text-sky-700'
                                    : 'bg-emerald-50 text-emerald-700'
                                }`}
                              >
                                {note.source === 'codeforces' ? 'Codeforces' : 'Striver'}
                              </span>
                            </div>

                            {note.cf_problem_name && (
                              <div className="mt-1.5 text-xs text-sky-700">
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
                              <p className="mt-2 whitespace-pre-wrap rounded-xl bg-zinc-50 px-3 py-2 text-xs leading-relaxed text-zinc-700">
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
        {/* Find Users */}
        <section className="space-y-4">
          <div className="ethereal-card space-y-3 rounded-3xl p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
                <Users className="h-4 w-4 text-zinc-400" />
                Find Users
              </h2>
              {loadingData && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />}
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name, username, or CF handle..."
                className="w-full rounded-full border border-zinc-200/80 bg-zinc-50/60 py-2 pl-10 pr-3 text-sm text-zinc-900 placeholder-zinc-400 outline-none focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200/70 bg-white">
              {otherUsers.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-zinc-400">
                  No other users found.
                </div>
              ) : (
                otherUsers.map((p) => {
                  const req = outgoingByOwner.get(p.id);
                  const isBusy = busyId === p.id || busyId === req?.id;

                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <Link href={`/u/${p.username}`} className="min-w-0 group">
                        <div className="truncate text-sm font-medium text-zinc-900 group-hover:underline">
                          {p.display_name}
                        </div>
                        <div className="truncate font-mono text-[11px] text-zinc-400">
                          @{p.username}
                          {p.cf_handle ? ` · cf:${p.cf_handle}` : ''}
                        </div>
                      </Link>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {!req && (
                          <button
                            disabled={isBusy}
                            onClick={() => void sendRequest(p.id)}
                            className="flex items-center gap-1 rounded-full bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-60"
                          >
                            <Send className="h-3 w-3" />
                            Request
                          </button>
                        )}

                        {req?.status === 'pending' && (
                          <>
                            <span className="flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-700">
                              <Clock className="h-3 w-3" />
                              Pending
                            </span>
                            <button
                              disabled={isBusy}
                              onClick={() => void removeRequest(req.id)}
                              title="Cancel request"
                              className="rounded-full border border-zinc-200 bg-white p-1.5 text-zinc-400 hover:text-zinc-800 disabled:opacity-60"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </>
                        )}

                        {req?.status === 'accepted' && (
                          <button
                            onClick={() => void openNotes(p)}
                            className="flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-500"
                          >
                            <NotebookPen className="h-3.5 w-3.5" />
                            View notes
                          </button>
                        )}

                        {req?.status === 'rejected' && (
                          <button
                            disabled={isBusy}
                            onClick={() => void sendRequest(p.id)}
                            className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-60"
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

          {acceptedFromOthers.length > 0 && (
            <div className="ethereal-card space-y-2.5 rounded-3xl p-5">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Accepted Access ({acceptedFromOthers.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                {acceptedFromOthers.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => void openNotes(p)}
                    className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                  >
                    <NotebookPen className="h-3.5 w-3.5" />
                    {p.display_name} (@{p.username})
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Incoming Requests */}
        <section className="ethereal-card h-fit space-y-3 rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
              <ShieldCheck className="h-4 w-4 text-zinc-400" />
              Requests for My Notes
            </h2>
            {pendingIncomingCount > 0 && (
              <span className="rounded-full bg-rose-500 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                {pendingIncomingCount} pending
              </span>
            )}
          </div>

          <div className="divide-y divide-zinc-100 overflow-hidden rounded-2xl border border-zinc-200/70 bg-white">
            {incomingRequests.length === 0 ? (
              <div className="px-4 py-10 text-center text-xs text-zinc-400">
                No one has requested access to your notes yet.
              </div>
            ) : (
              incomingRequests.map((req) => {
                const requester = profileMap.get(req.requester_id);
                const isBusy = busyId === req.id;

                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <Link
                      href={requester ? `/u/${requester.username}` : '#'}
                      className="min-w-0 group"
                    >
                      <div className="truncate text-sm font-medium text-zinc-900 group-hover:underline">
                        {requester?.display_name ?? 'User'}
                      </div>
                      <div className="truncate font-mono text-[11px] text-zinc-400">
                        @{requester?.username ?? req.requester_id.slice(0, 8)} ·{' '}
                        <span
                          className={
                            req.status === 'accepted'
                              ? 'text-emerald-600'
                              : req.status === 'pending'
                                ? 'text-rose-500'
                                : 'text-zinc-400'
                          }
                        >
                          {req.status}
                        </span>
                      </div>
                    </Link>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {req.status === 'pending' && (
                        <>
                          <button
                            disabled={isBusy}
                            onClick={() => void respondRequest(req.id, 'accepted')}
                            className="flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-500 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" />
                            Accept
                          </button>
                          <button
                            disabled={isBusy}
                            onClick={() => void respondRequest(req.id, 'rejected')}
                            className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-zinc-50 disabled:opacity-60"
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
                          className="flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-100 disabled:opacity-60"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      )}

                      {req.status === 'rejected' && (
                        <button
                          disabled={isBusy}
                          onClick={() => void respondRequest(req.id, 'accepted')}
                          className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 disabled:opacity-60"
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
