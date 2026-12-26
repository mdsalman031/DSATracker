'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, Loader2, User as UserIcon } from 'lucide-react';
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
      <div className="flex items-center justify-center py-20 text-sm text-zinc-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        Loading profile...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-zinc-800 bg-zinc-900/50 p-8 text-center">
        <UserIcon className="mx-auto mb-3 h-8 w-8 text-zinc-500" />
        <h1 className="text-base font-semibold text-zinc-100">Sign in to manage your profile</h1>
        <p className="mt-1 text-xs text-zinc-400">
          Set your display name, Codeforces handle, and 45-day challenge start date.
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
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-zinc-100">Profile & Settings</h1>
        <p className="text-xs text-zinc-400">
          Customize how you appear on the leaderboard and track your target day.
        </p>
      </div>

      <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-6">
        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {savedMsg && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>{savedMsg}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Username</label>
              <input
                type="text"
                disabled
                value={profile?.username ?? ''}
                className="w-full cursor-not-allowed rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 font-mono text-sm text-zinc-500"
              />
            </div>

            <div>
              <label htmlFor="displayName" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Display Name
              </label>
              <input
                id="displayName"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDraftDisplayName(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cfHandle" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Codeforces Handle (optional)
              </label>
              <input
                id="cfHandle"
                type="text"
                value={cfHandle}
                onChange={(e) => setDraftCfHandle(e.target.value)}
                placeholder="tourist"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-emerald-500/60"
              />
            </div>

            <div>
              <label htmlFor="startDate" className="mb-1.5 block text-xs font-medium text-zinc-300">
                Challenge Start Date
              </label>
              <input
                id="startDate"
                type="date"
                value={startDate}
                onChange={(e) => setDraftStartDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 font-mono text-sm text-zinc-100 outline-none focus:border-emerald-500/60"
              />
            </div>
          </div>

          <div>
            <label htmlFor="bio" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Goal / Bio (optional)
            </label>
            <textarea
              id="bio"
              rows={2}
              value={bio}
              onChange={(e) => setDraftBio(e.target.value)}
              placeholder="Cracking placements in 45 days..."
              className="w-full rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 outline-none focus:border-emerald-500/60"
            />
          </div>

          <div className="flex items-center justify-between border-t border-zinc-800 pt-4">
            <span className="truncate font-mono text-[11px] text-zinc-500">{user.email}</span>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-emerald-400 disabled:opacity-60"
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
