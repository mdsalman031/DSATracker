'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowUpRight, CheckCircle2, Loader2, User as UserIcon } from 'lucide-react';
import { useAuth } from '@/components/AuthProvider';
import { supabase } from '@/lib/supabase';

export default function ProfilePage() {
  const { user, profile, loading, refreshProfile } = useAuth();
  const [draftDisplayName, setDraftDisplayName] = useState<string | null>(null);
  const [draftCfHandle, setDraftCfHandle] = useState<string | null>(null);
  const [draftBio, setDraftBio] = useState<string | null>(null);
  const [draftStartDate, setDraftStartDate] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const displayName = draftDisplayName ?? profile?.display_name ?? '';
  const cfHandle = draftCfHandle ?? profile?.cf_handle ?? '';
  const bio = draftBio ?? profile?.bio ?? '';
  const startDate = draftStartDate ?? profile?.start_date ?? '';

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !supabase) return;

    setSaving(true);
    setError('');
    setSavedMsg('');
    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          display_name: displayName.trim() || profile?.username || 'Coder',
          cf_handle: cfHandle.trim(),
          bio: bio.trim(),
          start_date: startDate || new Date().toISOString().slice(0, 10),
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      await refreshProfile();
      setDraftDisplayName(null);
      setDraftCfHandle(null);
      setDraftBio(null);
      setDraftStartDate(null);
      setSavedMsg('Profile updated.');
    } catch {
      setError('Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-zinc-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-500" />
        Loading profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="ethereal-card mx-auto max-w-md rounded-3xl p-10 text-center">
        <UserIcon className="mx-auto mb-3 h-8 w-8 text-zinc-400" />
        <h1 className="text-base font-semibold text-zinc-950">Sign in to manage your profile</h1>
        <p className="mt-1 text-xs text-zinc-500">
          Set your display name, Codeforces handle, and 45-day challenge start date.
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
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Profile &amp; Settings
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Customize how you appear on the leaderboard and public profile.
          </p>
        </div>

        {profile?.username && (
          <Link
            href={`/u/${profile.username}`}
            className="inline-flex items-center gap-1 rounded-full border border-zinc-200/80 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:text-zinc-950"
          >
            View public profile
            <ArrowUpRight className="h-3.5 w-3.5 text-sky-600" />
          </Link>
        )}
      </div>

      <div className="ethereal-card rounded-3xl p-6 sm:p-7">
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {savedMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
            <span>{savedMsg}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-500">Username</label>
              <input
                type="text"
                disabled
                value={profile?.username ?? ''}
                className="w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-100/70 px-3.5 py-2.5 font-mono text-sm text-zinc-500"
              />
            </div>

            <div>
              <label htmlFor="displayName" className="mb-1.5 block text-xs font-medium text-zinc-700">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDraftDisplayName(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cfHandle" className="mb-1.5 block text-xs font-medium text-zinc-700">
                Codeforces Handle (optional)
              </label>
              <input
                id="cfHandle"
                type="text"
                value={cfHandle}
                onChange={(e) => setDraftCfHandle(e.target.value)}
                placeholder="tourist"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 font-mono text-sm text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <div>
              <label htmlFor="startDate" className="mb-1.5 block text-xs font-medium text-zinc-700">
                Challenge Start Date
              </label>
              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setDraftStartDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 font-mono text-sm text-zinc-950 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bio" className="mb-1.5 block text-xs font-medium text-zinc-700">
              Goal / Bio (optional)
            </label>
            <textarea
              id="bio"
              rows={2}
              value={bio}
              onChange={(e) => setDraftBio(e.target.value)}
              placeholder="Cracking placements in 45 days..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className="truncate font-mono text-[11px] text-zinc-400">{user.email}</span>
              <Link
                href="/reset-password"
                className="text-xs font-medium text-sky-700 underline decoration-sky-300 underline-offset-2 transition hover:text-sky-900"
              >
                Change password
              </Link>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-full bg-zinc-950 px-5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
