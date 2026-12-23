import {
  Building2,
  Check,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  ImagePlus,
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
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { loadCustomLogoUrl, saveCustomLogoUrl } from '../store/storage';
import { BridgeConfig, SheetConnection } from '../types';
import {
  buildAppsScriptSnippet,
  DEFAULT_SPREADSHEET_ID,
  formatIstTimestamp,
} from '../utils/tekton';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';
import TektonLogo from './TektonLogo';

interface SheetSettingsViewProps {
  userDisplayName: string;
  userEmail: string | null;
  authProviderLabel: string;
  bridgeConfig: BridgeConfig;
  bridgeBusy: boolean;
  onSaveBridge: (webAppUrl: string, sharedSecret: string) => Promise<void>;
  onDisconnectBridge: () => Promise<void>;
  sheetConnection: SheetConnection | null;
  isGoogleSignedIn: boolean;
  hasSheetsAccessToken: boolean;
  isGoogleSigningIn: boolean;
  leadsCount: number;
  auditsCount: number;
  syncing: boolean;
  onGoogleSignIn: () => void;
  onSync: () => void;
  onSwitchSheet: () => void;
  onOpenSheetSetup: () => void;
  onSignOut: () => void;
}

export function SheetSettingsView({
  userDisplayName,
  userEmail,
  authProviderLabel,
  bridgeConfig,
  bridgeBusy,
  onSaveBridge,
  onDisconnectBridge,
  sheetConnection,
  isGoogleSignedIn,
  hasSheetsAccessToken,
  isGoogleSigningIn,
  leadsCount,
  auditsCount,
  syncing,
  onGoogleSignIn,
  onSync,
  onSwitchSheet,
  onOpenSheetSetup,
  onSignOut,
}: SheetSettingsViewProps) {
  // Apps Script Bridge form
  const [bridgeUrl, setBridgeUrl] = useState(bridgeConfig.webAppUrl || '');
  const [bridgeSecret, setBridgeSecret] = useState('');
  const [bridgeMsg, setBridgeMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showScript, setShowScript] = useState(false);

  // Sync URL input when bridge config loads after mount
  useEffect(() => {
    if (bridgeConfig.webAppUrl && !bridgeUrl) {
      setBridgeUrl(bridgeConfig.webAppUrl);
    }
  }, [bridgeConfig.webAppUrl, bridgeUrl]);

  // Logo uploader
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hasCustomLogo, setHasCustomLogo] = useState(() => Boolean(loadCustomLogoUrl()));
  const [logoMessage, setLogoMessage] = useState<string | null>(null);

  const effectiveSpreadsheetId = sheetConnection?.spreadsheetId || DEFAULT_SPREADSHEET_ID;
  const scriptSnippet = useMemo(
    () => buildAppsScriptSnippet(effectiveSpreadsheetId),
    [effectiveSpreadsheetId]
  );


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
      {/* 1. Signed-in Account & Session Security */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">Account &amp; Security</h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Signed in as <strong className="text-slate-900">{userDisplayName}</strong>
                {userEmail && userEmail !== userDisplayName ? ` (${userEmail})` : ''} •{' '}
                {authProviderLabel}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Your session persists securely across browser reloads and app restarts via Firebase
                Authentication.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-xs font-medium text-rose-700 whitespace-nowrap hover:bg-rose-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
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
              Optional Bridge Secret Key (<code>BRIDGE_KEY</code>){' '}
              {bridgeConfig.hasSecret ? '(active in session — leave blank to keep)' : ''}
            </label>
            <input
              id="bridge-secret"
              type="password"
              value={bridgeSecret}
              onChange={(e) => setBridgeSecret(e.target.value)}
              placeholder="Matches BRIDGE_KEY inside Apps Script (optional)"
              className="h-9 w-full rounded-lg border border-slate-300 px-3 text-xs focus:border-[#082447] focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Default Sheet ID in script:{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px]">
                {effectiveSpreadsheetId}
              </code>
              . Optional key is kept in memory only (never written to browser storage).
            </p>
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
                {isGoogleSignedIn && hasSheetsAccessToken && userEmail
                  ? `Google Sheets OAuth active: ${userEmail}`
                  : isGoogleSignedIn
                  ? 'Re-authorize with Google to refresh the Sheets OAuth token for Direct mode (not required when using Apps Script Bridge).'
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

          {!isGoogleSignedIn || !hasSheetsAccessToken ? (
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              isSigningIn={isGoogleSigningIn}
              label={isGoogleSignedIn ? 'Authorize Google Sheets' : 'Sign in with Google'}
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
