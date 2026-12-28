'use client';

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!supabase) {
      setError('Supabase is not configured yet.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }

    setSubmitting(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo,
      });

      if (resetError) {
        setError(resetError.message);
        return;
      }

      setSent(true);
    } catch {
      setError('Something went wrong while sending the reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-md flex-col justify-center py-8 sm:py-16">
      <div className="ethereal-card rounded-3xl p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-zinc-950 font-mono text-xs font-bold text-white shadow-sm">
            45
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-zinc-950">
              Reset your password
            </h1>
            <p className="text-xs text-zinc-500">
              We&apos;ll email you a secure link to choose a new one
            </p>
          </div>
        </div>

        {!isSupabaseConfigured && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
            <span>Supabase is not connected yet. You can still browse in local preview mode.</span>
          </div>
        )}

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
            <span>{error}</span>
          </div>
        )}

        {sent ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div className="space-y-1">
                <p className="font-semibold">Check your inbox</p>
                <p className="text-emerald-800">
                  If an account exists for <span className="font-mono font-medium">{email.trim()}</span>,
                  we sent a password reset link. Check your spam folder if you don&apos;t see it in a minute.
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => {
                  setSent(false);
                  setError('');
                }}
                className="flex flex-1 items-center justify-center rounded-full border border-zinc-200 bg-white px-4 py-2.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:text-zinc-950"
              >
                Use a different email
              </button>
              <Link
                href="/login"
                className="flex flex-1 items-center justify-center rounded-full bg-zinc-950 px-4 py-2.5 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
              >
                Back to sign in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-xs font-medium text-zinc-700">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              <span>{submitting ? 'Sending link...' : 'Send reset link'}</span>
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-zinc-500">
          <Link
            href="/login"
            className="inline-flex items-center gap-1 font-semibold text-zinc-950 underline decoration-sky-400 underline-offset-2 hover:text-sky-700"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
