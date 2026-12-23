import { X } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { emailSignIn } from '../services/firebase'; // adjust path if your firebase.ts is elsewhere
import { GoogleSignInButton } from './GoogleSignInButton';
import TektonLogo from './TektonLogo';

interface SignInModalProps {
  open: boolean;
  isSigningIn: boolean;
  notice: string | null;
  reason?: string;
  onSignIn: () => void;
  onClose: () => void;
}

export function SignInModal({
  open,
  isSigningIn,
  notice,
  reason,
  onSignIn,
  onClose,
}: SignInModalProps) {
  const isNative = Capacitor.isNativePlatform();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [isEmailLoading, setIsEmailLoading] = useState(false);

  const busy = isSigningIn || isEmailLoading;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setIsEmailLoading(true);
    try {
      await emailSignIn(email, password);
      onClose();
    } catch (err: any) {
      setLocalError(err?.message || 'Sign-in failed. Check your email and password.');
    } finally {
      setIsEmailLoading(false);
    }
  };

  const displayError = localError || notice;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signin-modal-title"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <TektonLogo variant="dark" size="sm" />
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close sign-in dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-6">
          <div>
            <h2
              id="signin-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              Sign in to Tekton Leads
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {reason ||
                'Sign in with your Tekton Elevators account to save new leads, view live statuses, and sync updates.'}
            </p>
          </div>

          {displayError && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {displayError}
            </div>
          )}

          <form onSubmit={handleEmailSubmit} className="space-y-3">
            <div>
              <label
                htmlFor="signin-email"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Email
              </label>
              <input
                id="signin-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="you@tektonelevators.com"
                disabled={busy}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#081B36] focus:ring-2 focus:ring-[#081B36]/15 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="signin-password"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Password
              </label>
              <input
                id="signin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                disabled={busy}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#081B36] focus:ring-2 focus:ring-[#081B36]/15 disabled:opacity-60"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-lg bg-[#081B36] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0d284f] disabled:opacity-60"
            >
              {isEmailLoading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {!isNative && (
            <>
              <div className="flex items-center gap-3 py-1">
                <div className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  or
                </span>
                <div className="h-px flex-1 bg-slate-200" />
              </div>

              <GoogleSignInButton
                onClick={onSignIn}
                isSigningIn={busy}
                fullWidth
              />
            </>
          )}

          <p className="text-center text-[11px] text-slate-500">
            {isNative
              ? 'Secured by Firebase Email/Password authentication.'
              : 'Uses Google Sheets permission only for browser sign-in. Your access token stays in memory for this session.'}
          </p>
        </div>
      </div>
    </div>
  );
}
