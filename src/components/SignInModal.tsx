import { X } from 'lucide-react';
import { useEffect } from 'react';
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSigningIn) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, isSigningIn, onClose]);

  if (!open) return null;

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
            disabled={isSigningIn}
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
              Sign in to sync Google Sheets
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              {reason ||
                'Connect your Google account to save new leads, view live statuses, and record every change in your Tekton Elevators Google Sheet.'}
            </p>
          </div>

          {notice && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
            >
              {notice}
            </div>
          )}

          <GoogleSignInButton
            onClick={onSignIn}
            isSigningIn={isSigningIn}
            fullWidth
          />

          <p className="text-center text-[11px] text-slate-500">
            Uses Google Sheets permission only. Your access token stays in memory
            for this session and is never saved to browser storage.
          </p>
        </div>
      </div>
    </div>
  );
}
