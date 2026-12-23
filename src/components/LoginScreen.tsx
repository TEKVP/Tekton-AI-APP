import { Eye, EyeOff, Lock, RefreshCw, ShieldCheck, User } from 'lucide-react';
import { FormEvent, useState } from 'react';
import TektonLogo from './TektonLogo';

interface LoginScreenProps {
  needsSetup: boolean;
  busy: boolean;
  error: string | null;
  onLogin: (username: string, password: string) => Promise<void>;
  onSetup: (username: string, password: string) => Promise<void>;
}

export function LoginScreen({
  needsSetup,
  busy,
  error,
  onLogin,
  onSetup,
}: LoginScreenProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const trimmedUser = username.trim();
    if (!trimmedUser) {
      setLocalError('Enter your username.');
      return;
    }
    if (!password) {
      setLocalError('Enter your password.');
      return;
    }

    if (needsSetup) {
      if (trimmedUser.length < 3) {
        setLocalError('Username must be at least 3 characters.');
        return;
      }
      if (password.length < 6) {
        setLocalError('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalError('Passwords do not match.');
        return;
      }
      await onSetup(trimmedUser, password);
      return;
    }

    await onLogin(trimmedUser, password);
  };

  const displayError = localError || error;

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
              {needsSetup ? 'Set Up Admin Login' : 'Sign in to Dashboard'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              {needsSetup
                ? 'Create your secure username and password once. You can change them anytime inside CRM Settings.'
                : 'Enter your Tekton Elevators CRM credentials to access leads, analytics, and two-way Google Sheets sync.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 px-6 py-6 sm:px-7" noValidate>
            {displayError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800"
              >
                {displayError}
              </div>
            )}

            <div>
              <label
                htmlFor="crm-username"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Username
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="crm-username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder="Enter username"
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#082447] focus:outline-none focus:ring-2 focus:ring-[#082447]/15"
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
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (localError) setLocalError(null);
                  }}
                  placeholder={needsSetup ? 'Minimum 6 characters' : 'Enter password'}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#082447] focus:outline-none focus:ring-2 focus:ring-[#082447]/15"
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

            {needsSetup && (
              <div>
                <label
                  htmlFor="crm-password-confirm"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="crm-password-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    placeholder="Re-enter password"
                    className="h-11 w-full rounded-lg border border-slate-300 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#082447] focus:outline-none focus:ring-2 focus:ring-[#082447]/15"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#082447] px-4 text-sm font-semibold text-white transition hover:bg-[#0D3260] disabled:opacity-60"
            >
              {busy && <RefreshCw className="h-4 w-4 animate-spin" />}
              {needsSetup ? 'Create Login & Enter Dashboard' : 'Enter Dashboard'}
            </button>

            <p className="pt-1 text-center text-[11px] text-slate-500">
              Protected session verified on the server • Tekton Elevators Enterprise CRM
            </p>
          </form>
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
