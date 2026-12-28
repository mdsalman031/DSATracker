'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

type RecoveryStatus = 'unconfigured' | 'checking' | 'ready' | 'invalid' | 'success';

function getUrlErrorMessage(): string | null {
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const errorDesc =
    searchParams.get('error_description') || hashParams.get('error_description');
  const errorCode = searchParams.get('error') || hashParams.get('error');

  if (errorDesc) {
    return errorDesc.replace(/\+/g, ' ');
  }
  if (errorCode) {
    return 'This password reset link is invalid or has expired.';
  }
  return null;
}

export default function ResetPasswordPage() {
  const [status, setStatus] = useState<RecoveryStatus>(
    isSupabaseConfigured ? 'checking' : 'unconfigured'
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const codeExchangedRef = useRef(false);

  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    let active = true;

    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY' && session) {
        setStatus((prev) => (prev === 'success' ? prev : 'ready'));
        setError('');
      } else if (event === 'SIGNED_IN' && session) {
        setStatus((prev) => (prev === 'checking' ? 'ready' : prev));
      }
    });

    const verifySession = async () => {
      const urlError = getUrlErrorMessage();
      if (urlError) {
        if (!active) return;
        setError(urlError);
        setStatus('invalid');
        return;
      }

      const searchParams = new URLSearchParams(window.location.search);
      const code = searchParams.get('code');

      if (code && !codeExchangedRef.current) {
        codeExchangedRef.current = true;
        const { error: exchangeError } = await client.auth.exchangeCodeForSession(code);
        if (!active) return;
        if (exchangeError) {
          setError(exchangeError.message || 'This reset link is invalid or has expired.');
          setStatus('invalid');
          return;
        }
        window.history.replaceState({}, document.title, window.location.pathname);
        setStatus('ready');
        return;
      }

      const { data } = await client.auth.getSession();
      if (!active) return;

      if (data.session) {
        setStatus('ready');
        return;
      }

      // Brief grace period in case detectSessionInUrl is still processing hash tokens
      const hasRecoveryHash = window.location.hash.includes('access_token=');
      if (hasRecoveryHash) {
        await new Promise((resolve) => setTimeout(resolve, 600));
        if (!active) return;
        const retry = await client.auth.getSession();
        if (!active) return;
        if (retry.data.session) {
          setStatus('ready');
          return;
        }
      }

      setStatus('invalid');
    };

    void verifySession();

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!supabase) {
      setError('Supabase is not configured yet.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        setError(updateError.message);
        return;
      }

      if (window.location.hash || window.location.search) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      setPassword('');
      setConfirmPassword('');
      setStatus('success');
    } catch {
      setError('Something went wrong while updating your password.');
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
              Set a new password
            </h1>
            <p className="text-xs text-zinc-500">Choose a strong password for your account</p>
          </div>
        </div>

        {status === 'unconfigured' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 rounded-2xl border border-sky-200 bg-sky-50/70 p-3 text-xs text-sky-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-500" />
              <span>Supabase is not connected yet. You can still browse in local preview mode.</span>
            </div>
            <Link
              href="/login"
              className="flex w-full items-center justify-center rounded-full bg-zinc-950 px-4 py-2.5 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
            >
              Back to sign in
            </Link>
          </div>
        )}

        {status === 'checking' && (
          <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-sky-500" />
            <p className="text-xs text-zinc-500">Verifying your reset link...</p>
          </div>
        )}

        {status === 'invalid' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <div className="space-y-1">
                <p className="font-semibold">Link invalid or expired</p>
                <p>
                  {error ||
                    'Please request a new password reset email and open the link directly from your inbox.'}
                </p>
              </div>
            </div>

            <Link
              href="/forgot-password"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800"
            >
              Request a new link
              <ArrowRight className="h-4 w-4" />
            </Link>

            <p className="text-center text-xs text-zinc-500">
              Remembered it?{' '}
              <Link
                href="/login"
                className="font-semibold text-zinc-950 underline decoration-sky-400 underline-offset-2 hover:text-sky-700"
              >
                Sign in
              </Link>
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
              <div className="space-y-1">
                <p className="font-semibold">Password updated</p>
                <p className="text-emerald-800">
                  Your password has been changed successfully. You&apos;re signed in and ready to go.
                </p>
              </div>
            </div>

            <Link
              href="/"
              className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800"
            >
              Continue to tracker
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}

        {status === 'ready' && (
          <>
            {error && (
              <div className="mb-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="new-password"
                  className="mb-1.5 block text-xs font-medium text-zinc-700"
                >
                  New Password
                </label>
                <div className="relative">
                  <input
                    id="new-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 py-2.5 pl-3.5 pr-10 text-sm text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 transition hover:text-zinc-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className="mb-1.5 block text-xs font-medium text-zinc-700"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    id="confirm-password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="w-full rounded-xl border border-zinc-200 bg-zinc-50/50 py-2.5 pl-3.5 pr-10 text-sm text-zinc-950 placeholder-zinc-400 outline-none transition focus:border-sky-400 focus:bg-white focus:ring-2 focus:ring-sky-100"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 transition hover:text-zinc-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                <span>{submitting ? 'Updating password...' : 'Update password'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
