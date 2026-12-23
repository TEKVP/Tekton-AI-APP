import { ChevronDown, ChevronUp, Eye, EyeOff, Lock, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { GoogleSignInButton } from './GoogleSignInButton';
import TektonLogo from './TektonLogo';

interface LoginScreenProps {
  busy: boolean;
  googleBusy: boolean;
  error: string | null;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onClearError: () => void;
}

export function LoginScreen({
  busy,
  googleBusy,
  error,
  onGoogleSignIn,
  onEmailSignIn,
  onClearError,
}: LoginScreenProps) {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const anyBusy = busy || googleBusy;
  const displayError = localError || error;

  const handleGoogleClick = () => {
    setLocalError(null);
    onClearError();
    void onGoogleSignIn();
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (anyBusy) return;
    setLocalError(null);
    onClearError();

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setLocalError('Enter your email address.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setLocalError('Enter a valid email address.');
      return;
    }
    if (!password) {
      setLocalError('Enter your password.');
      return;
    }

    await onEmailSignIn(trimmedEmail, password);
  };

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#082447] text-white">
      {/* Top Bar */}
      <header className="flex items-center justify-between px-6 py-5 sm:px-10">
        <TektonLogo variant="light" size="md" />
        <a
          href="https://www.tektonelevators.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-slate-300 transition-colors hover:text-[#E6B15C] whitespace-nowrap"
        >
          tektonelevators.com
        </a>
      </header>

      {/* Main Auth Area */}
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-5 py-8">
        <section className="w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-900 shadow-2xl">
          <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-5 sm:px-7">
            <div className="flex items-center justify-between gap-3">
              <TektonLogo variant="dark" size="sm" />
              <span className="inline-flex items-center gap-1 rounded-md bg-[#082447]/8 px-2.5 py-1 text-[11px] font-semibold text-[#082447]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#9C671D]" />
                CRM Portal
              </span>
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
              Sign in to Dashboard
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Use your authorized Google account to access Tekton Elevators leads, analytics, and
              two-way Google Sheets sync.
            </p>
          </div>

          <div className="space-y-4 px-6 py-6 sm:px-7">
            {displayError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium leading-relaxed text-rose-800"
              >
                {displayError}
              </div>
            )}

            {/* Primary Login Flow: Google Sign-In */}
            <div className="space-y-2.5">
              <GoogleSignInButton
                onClick={handleGoogleClick}
                isSigningIn={googleBusy}
                label="Continue with Google"
                fullWidth
              />
              {googleBusy && (
                <p className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#082447]">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Opening Google Sign-In…
                </p>
              )}
              <p className="text-center text-[11px] text-slate-500">
                Sessions stay signed in securely across reloads and app restarts.
              </p>
            </div>

            {/* Secondary Working Fallback: Firebase Email / Password */}
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => {
                  setShowEmailForm((prev) => !prev);
                  setLocalError(null);
                  onClearError();
                }}
                aria-expanded={showEmailForm}
                className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              >
                <span>Or sign in with Email &amp; Password</span>
                {showEmailForm ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>

              {showEmailForm && (
                <form onSubmit={handleEmailSubmit} className="mt-3 space-y-3.5" noValidate>
                  <div>
                    <label
                      htmlFor="crm-email"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="crm-email"
                        type="email"
                        autoComplete="email"
                        disabled={anyBusy}
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          if (localError) setLocalError(null);
                          if (error) onClearError();
                        }}
                        placeholder="you@tektonelevators.com"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#082447] focus:outline-none focus:ring-2 focus:ring-[#082447]/15 disabled:bg-slate-50 disabled:opacity-60"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="crm-password"
                      className="mb-1.5 block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        id="crm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        disabled={anyBusy}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (localError) setLocalError(null);
                          if (error) onClearError();
                        }}
                        placeholder="Enter password"
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#082447] focus:outline-none focus:ring-2 focus:ring-[#082447]/15 disabled:bg-slate-50 disabled:opacity-60"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={anyBusy}
                    className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#082447] px-4 text-sm font-semibold text-white transition hover:bg-[#0D3260] disabled:opacity-60"
                  >
                    {busy && <RefreshCw className="h-4 w-4 animate-spin" />}
                    {busy ? 'Signing in…' : 'Sign in with Email'}
                  </button>
                  <p className="text-center text-[11px] text-slate-500">
                    For accounts configured in Firebase Authentication (Email/Password provider).
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-6 py-4 text-xs text-slate-300 sm:px-10">
        <span>Tekton Elevators · Precision Vertical Mobility</span>
        <span>+91 89254 48131 · info@tektonelevators.com</span>
      </footer>
    </div>
  );
}
