import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  ImagePlus,
  KeyRound,
  Link2,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Unlink,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { loadCustomLogoUrl, saveCustomLogoUrl } from '../store/storage';
import { BridgeConfig, SheetConnection } from '../types';
import { buildAppsScriptSnippet, formatIstTimestamp } from '../utils/tekton';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';
import TektonLogo from './TektonLogo';

interface SheetSettingsViewProps {
  crmUsername: string;
  envOverride: boolean;
  onChangeCredentials: (
    currentPassword: string,
    newUsername: string,
    newPassword: string
  ) => Promise<void>;
  bridgeConfig: BridgeConfig;
  bridgeBusy: boolean;
  onSaveBridge: (webAppUrl: string, sharedSecret: string) => Promise<void>;
  onDisconnectBridge: () => Promise<void>;
  sheetConnection: SheetConnection | null;
  googleEmail: string | null;
  isGoogleSignedIn: boolean;
  isGoogleSigningIn: boolean;
  leadsCount: number;
  auditsCount: number;
  syncing: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  onSync: () => void;
  onSwitchSheet: () => void;
  onOpenSheetSetup: () => void;
  onCrmLogout: () => void;
}

export function SheetSettingsView({
  crmUsername,
  envOverride,
  onChangeCredentials,
  bridgeConfig,
  bridgeBusy,
  onSaveBridge,
  onDisconnectBridge,
  sheetConnection,
  googleEmail,
  isGoogleSignedIn,
  isGoogleSigningIn,
  leadsCount,
  auditsCount,
  syncing,
  onGoogleSignIn,
  onGoogleSignOut,
  onSync,
  onSwitchSheet,
  onOpenSheetSetup,
  onCrmLogout,
}: SheetSettingsViewProps) {
  // Change Credentials form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(crmUsername);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [credBusy, setCredBusy] = useState(false);
  const [credMsg, setCredMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Apps Script Bridge form
  const [bridgeUrl, setBridgeUrl] = useState(bridgeConfig.webAppUrl || '');
  const [bridgeSecret, setBridgeSecret] = useState('');
  const [bridgeMsg, setBridgeMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScript, setShowScript] = useState(false);

  // Logo uploader
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hasCustomLogo, setHasCustomLogo] = useState(() => Boolean(loadCustomLogoUrl()));
  const [logoMessage, setLogoMessage] = useState<string | null>(null);

  const scriptSnippet = useMemo(
    () => buildAppsScriptSnippet(sheetConnection?.spreadsheetId || ''),
    [sheetConnection?.spreadsheetId]
  );

  const handleCredSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCredMsg(null);
    if (!currentPassword) {
      setCredMsg({ kind: 'err', text: 'Enter your current password.' });
      return;
    }
    if (newUsername.trim().length < 3) {
      setCredMsg({ kind: 'err', text: 'Username must be at least 3 characters.' });
      return;
    }
    if (newPassword.length < 6) {
      setCredMsg({ kind: 'err', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setCredMsg({ kind: 'err', text: 'New passwords do not match.' });
      return;
    }
    setCredBusy(true);
    try {
      await onChangeCredentials(currentPassword, newUsername.trim(), newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setCredMsg({ kind: 'ok', text: 'Login credentials updated securely.' });
    } catch (err) {
      setCredMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Failed to update credentials.',
      });
    } finally {
      setCredBusy(false);
    }
  };

  const handleBridgeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBridgeMsg(null);
    try {
      await onSaveBridge(bridgeUrl.trim(), bridgeSecret.trim());
      setBridgeSecret('');
      setBridgeMsg({ kind: 'ok', text: 'Two-way Google Sheet bridge connected and synced.' });
    } catch (err) {
      setBridgeMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not connect bridge URL.',
      });
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(scriptSnippet);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleLogoFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoMessage('Please select a PNG, JPG, SVG, or WebP image file.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setLogoMessage('Logo file must be smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        saveCustomLogoUrl(reader.result);
        setHasCustomLogo(true);
        setLogoMessage('Custom logo applied across the CRM.');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleResetLogo = () => {
    saveCustomLogoUrl(null);
    setHasCustomLogo(false);
    setLogoMessage('Restored official Tekton Elevators logo.');
  };

  return (
    <div className="max-w-3xl space-y-5">
      {/* 1. Login Credentials & Security */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Login Credentials &amp; Security
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Signed in as <strong className="text-slate-800">{crmUsername}</strong> • Passwords
                are hashed on the server and never stored in plain text.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCrmLogout}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-medium text-rose-700 whitespace-nowrap hover:bg-rose-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Lock / Sign Out
          </button>
        </div>

        {envOverride ? (
          <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Your login username and password are currently managed via server secrets (
              <code>CRM_ADMIN_USERNAME</code> / <code>CRM_ADMIN_PASSWORD</code>). Update them in
              Settings → Secrets to change credentials.
            </span>
          </div>
        ) : (
          <form onSubmit={handleCredSubmit} className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="cred-new-user" className="mb-1 block text-xs font-medium text-slate-700">
                Username
              </label>
              <input
                id="cred-new-user"
                type="text"
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#082447] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cred-current-pass" className="mb-1 block text-xs font-medium text-slate-700">
                Current Password
              </label>
              <input
                id="cred-current-pass"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#082447] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cred-new-pass" className="mb-1 block text-xs font-medium text-slate-700">
                New Password
              </label>
              <input
                id="cred-new-pass"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#082447] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cred-confirm-pass" className="mb-1 block text-xs font-medium text-slate-700">
                Confirm New Password
              </label>
              <input
                id="cred-confirm-pass"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="h-9 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-[#082447] focus:outline-none"
              />
            </div>

            {credMsg && (
              <div
                role="alert"
                className={`rounded-lg border px-3.5 py-2 text-xs sm:col-span-2 ${
                  credMsg.kind === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {credMsg.text}
              </div>
            )}

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={credBusy}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#082447] px-4 text-xs font-semibold text-white hover:bg-[#0D3260] disabled:opacity-60"
              >
                {credBusy && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                Update Login Credentials
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. Two-Way Google Sheets Sync — Option A: Apps Script Bridge */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Two-Way Google Sheets Sync — Apps Script Bridge (Recommended)
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                Works smoothly on web and Android APK with no Google OAuth popup. Edit leads from the
                CRM <strong>or</strong> directly inside Google Sheets and sync both ways.
              </p>
            </div>
          </div>
          {bridgeConfig.configured && (
            <span className="rounded-md bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
              Connected
            </span>
          )}
        </div>

        <form onSubmit={handleBridgeSubmit} className="mt-4 space-y-3">
          <div>
            <label htmlFor="bridge-url" className="mb-1 block text-xs font-medium text-slate-700">
              Google Apps Script Web App URL
            </label>
            <input
              id="bridge-url"
              type="url"
              required
              value={bridgeUrl}
              onChange={(e) => setBridgeUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="h-9 w-full rounded-lg border border-slate-300 px-3 font-mono text-xs focus:border-[#082447] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="bridge-secret" className="mb-1 block text-xs font-medium text-slate-700">
              Optional Bridge Secret Key {bridgeConfig.hasSecret ? '(already set — leave blank to keep)' : ''}
            </label>
            <input
              id="bridge-secret"
              type="password"
              value={bridgeSecret}
              onChange={(e) => setBridgeSecret(e.target.value)}
              placeholder="Matches BRIDGE_KEY inside Apps Script (optional)"
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#082447] focus:outline-none"
            />
          </div>

          {bridgeMsg && (
            <div
              role="alert"
              className={`rounded-lg border px-3.5 py-2 text-xs ${
                bridgeMsg.kind === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-rose-200 bg-rose-50 text-rose-800'
              }`}
            >
              {bridgeMsg.text}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={bridgeBusy}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#082447] px-4 text-xs font-semibold text-white hover:bg-[#0D3260] disabled:opacity-60"
            >
              {bridgeBusy && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
              Save &amp; Sync Bridge
            </button>
            <button
              type="button"
              onClick={() => setShowScript((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {showScript ? 'Hide Two-Way Script' : 'View Two-Way Script'}
            </button>
            {bridgeConfig.configured && (
              <>
                <button
                  type="button"
                  onClick={onSync}
                  disabled={syncing}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  Sync Now
                </button>
                <button
                  type="button"
                  onClick={() => void onDisconnectBridge()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Unlink className="h-3.5 w-3.5" />
                  Disconnect
                </button>
              </>
            )}
          </div>
        </form>

        {showScript && (
          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                Paste into <strong>Extensions → Apps Script → Deploy → Web App</strong> (Execute as:{' '}
                <strong>Me</strong>, Access: <strong>Anyone</strong>). If updating an older script,
                click <strong>Manage deployments → Edit → New version → Deploy</strong>.
              </p>
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedScript ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy Script
                  </>
                )}
              </button>
            </div>
            <pre className="max-h-72 overflow-auto rounded-lg bg-[#082447] p-3.5 font-mono text-[11px] leading-relaxed text-slate-100">
              {scriptSnippet}
            </pre>
          </div>
        )}
      </section>

      {/* 3. Option B: Direct Google OAuth Connection */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Direct Google OAuth Connection (Optional)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {isGoogleSignedIn && googleEmail
                  ? `Google account connected: ${googleEmail}`
                  : 'Use your Google account directly to auto-create formatted Leads & AuditLog tabs.'}
              </p>
              {sheetConnection && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {sheetConnection.spreadsheetTitle} ({leadsCount} leads, {auditsCount} log rows) •
                  Synced {formatIstTimestamp(sheetConnection.lastSyncedAt)}
                </p>
              )}
            </div>
          </div>

          {!isGoogleSignedIn ? (
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              isSigningIn={isGoogleSigningIn}
              compact
            />
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {sheetConnection && (
                <a
                  href={sheetConnection.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Sheet
                </a>
              )}
              <button
                type="button"
                onClick={sheetConnection ? onSwitchSheet : onOpenSheetSetup}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {sheetConnection ? 'Switch Sheet' : 'Connect / Create Sheet'}
              </button>
              <button
                type="button"
                onClick={onGoogleSignOut}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 text-xs font-medium text-rose-700 hover:bg-rose-50"
              >
                Disconnect Google
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4. Company Logo */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900">Company Logo</h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Displays the official Tekton Elevators logo by default. Upload a custom image if needed.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex flex-col items-start justify-center rounded-lg border border-slate-200 bg-[#082447] px-4 py-5">
            <span className="mb-2 text-[10px] font-medium uppercase tracking-wider text-slate-300">
              On Dark Navy Sidebar
            </span>
            <TektonLogo variant="light" size="md" />
          </div>
          <div className="flex flex-col items-start justify-center rounded-lg border border-slate-200 bg-white px-4 py-5">
            <span className="mb-2 text-[10px] font-medium uppercase tracking-wider text-slate-500">
              On Light Header &amp; Dialogs
            </span>
            <TektonLogo variant="dark" size="md" />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/svg+xml,image/webp"
            onChange={handleLogoFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#082447] px-4 text-xs font-semibold text-white whitespace-nowrap hover:bg-[#0D3260]"
          >
            <ImagePlus className="h-4 w-4 text-[#E6B15C]" />
            Upload Custom Logo
          </button>
          {hasCustomLogo && (
            <button
              type="button"
              onClick={handleResetLogo}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Use Official Tekton Logo
            </button>
          )}
        </div>
        {logoMessage && (
          <p className="mt-2.5 text-xs font-medium text-emerald-700">{logoMessage}</p>
        )}
      </section>

      {/* 5. Android App & Free APK */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <Smartphone className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Android App &amp; Free APK
              </h3>
              <p className="mt-0.5 max-w-lg text-xs leading-relaxed text-slate-600">
                Install Tekton Leads on your phone at zero cloud cost, or push to GitHub to
                auto-build <code className="rounded bg-slate-100 px-1 py-0.5">tekton-elevators.apk</code>.
              </p>
            </div>
          </div>
          <PWAInstallButton alwaysShowGuide />
        </div>
      </section>

      {/* 6. Tekton Elevators Directory */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Building2 className="h-4.5 w-4.5 text-[#9C671D]" />
          <h3 className="text-sm font-semibold text-slate-900">
            Tekton Elevators — Workspace Reference
          </h3>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 text-sm text-slate-700 sm:grid-cols-2">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-slate-400" />
            <a
              href="https://www.tektonelevators.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#9C671D] hover:underline"
            >
              www.tektonelevators.com
            </a>
          </div>
          <div className="flex items-center gap-2">
            <Mail className="h-4 w-4 text-slate-400" />
            <a href="mailto:info@tektonelevators.com" className="hover:underline">
              info@tektonelevators.com
            </a>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-slate-400" />
            <span>+91 89254 48131 / +91 95001 58530</span>
          </div>
          <div className="text-xs text-slate-500">
            Currency: INR (₹, Indian lakh/crore) • Timezone: IST
          </div>
        </div>
      </section>
    </div>
  );
}
