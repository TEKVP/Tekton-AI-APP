import {
  Building2,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  ImagePlus,
  LogOut,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Unlink,
} from 'lucide-react';
import { ChangeEvent, useRef, useState } from 'react';
import { SheetConnection } from '../types';
import { formatIstTimestamp } from '../utils/tekton';
import { loadCustomLogoUrl, saveCustomLogoUrl } from '../store/storage';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';
import TektonLogo from './TektonLogo';

interface SheetSettingsViewProps {
  sheetConnection: SheetConnection | null;
  userEmail: string | null;
  isSignedIn: boolean;
  isSigningIn: boolean;
  leadsCount: number;
  auditsCount: number;
  syncing: boolean;
  onSignIn: () => void;
  onSync: () => void;
  onSwitchSheet: () => void;
  onSignOut: () => void;
  onOpenSheetSetup: () => void;
}

export function SheetSettingsView({
  sheetConnection,
  userEmail,
  isSignedIn,
  isSigningIn,
  leadsCount,
  auditsCount,
  syncing,
  onSignIn,
  onSync,
  onSwitchSheet,
  onSignOut,
  onOpenSheetSetup,
}: SheetSettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [hasCustomLogo, setHasCustomLogo] = useState(() => Boolean(loadCustomLogoUrl()));
  const [logoMessage, setLogoMessage] = useState<string | null>(null);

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
        setLogoMessage('Custom logo applied across the app.');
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
      {/* Brand Logo */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Company Logo
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Uses the official Tekton Elevators logo from tektonelevators.com by
              default. You can also upload a custom image if needed.
            </p>
          </div>
        </div>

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
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#082447] px-4 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0D3260]"
          >
            <ImagePlus className="h-4 w-4 text-[#E6B15C]" />
            Upload Custom Logo
          </button>
          {hasCustomLogo && (
            <button
              type="button"
              onClick={handleResetLogo}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Use Official Tekton Logo
            </button>
          )}
        </div>
        {logoMessage && (
          <p className="mt-2.5 text-xs font-medium text-emerald-700">
            {logoMessage}
          </p>
        )}
      </section>

      {/* Google Account */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h3 className="text-sm font-semibold text-slate-900">Google Account</h3>
        {isSignedIn && userEmail ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-slate-900">{userEmail}</p>
              <p className="text-xs text-slate-500">
                Connected to Google Sheets. Access token stays in memory only.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3.5 text-sm font-medium text-rose-700 whitespace-nowrap hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="max-w-md text-xs leading-relaxed text-slate-600">
              Sign in with Google inside the app to create or connect your
              Tekton Elevators Google Sheet and sync leads live.
            </p>
            <GoogleSignInButton
              onClick={onSignIn}
              isSigningIn={isSigningIn}
              compact
            />
          </div>
        )}
      </section>

      {/* Connected Google Sheet */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {sheetConnection
                  ? sheetConnection.spreadsheetTitle
                  : 'No Google Sheet connected yet'}
              </h2>
              {sheetConnection ? (
                <>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Tabs: {sheetConnection.leadsTabName} ({leadsCount} leads) •{' '}
                    {sheetConnection.auditTabName} ({auditsCount} log rows)
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Last synced: {formatIstTimestamp(sheetConnection.lastSyncedAt)}
                  </p>
                </>
              ) : (
                <p className="mt-0.5 text-xs text-slate-500">
                  {isSignedIn
                    ? 'Create a new Tekton Leads Sheet or link your existing one.'
                    : 'Sign in with Google above to connect or create a spreadsheet.'}
                </p>
              )}
            </div>
          </div>

          {sheetConnection && (
            <a
              href={sheetConnection.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Google Sheet
            </a>
          )}
        </div>

        {sheetConnection ? (
          <>
            <div className="mt-4 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              Spreadsheet ID:{' '}
              <code className="font-mono font-medium text-slate-900">
                {sheetConnection.spreadsheetId}
              </code>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onSync}
                disabled={!isSignedIn || syncing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#082447] px-4 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0D3260] disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Sync Now
              </button>
              <button
                type="button"
                onClick={onSwitchSheet}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50"
              >
                <Unlink className="h-3.5 w-3.5" />
                Switch / Connect Another Sheet
              </button>
            </div>
          </>
        ) : (
          isSignedIn && (
            <div className="mt-4">
              <button
                type="button"
                onClick={onOpenSheetSetup}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#082447] px-4 text-sm font-medium text-white hover:bg-[#0D3260]"
              >
                Connect or Create Sheet
              </button>
            </div>
          )
        )}
      </section>

      {/* Mobile App & Free APK Setup */}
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
                Install Tekton Leads directly on your phone for zero cloud cost,
                or export the source code to GitHub to build a downloadable{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-800">
                  app-debug.apk
                </code>{' '}
                automatically via the included free GitHub Actions workflow.
              </p>
            </div>
          </div>
          <PWAInstallButton alwaysShowGuide />
        </div>
        <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
          Included in source:{' '}
          <code className="font-mono text-slate-800">build-apk.bat</code>,{' '}
          <code className="font-mono text-slate-800">build-apk.sh</code>,{' '}
          <code className="font-mono text-slate-800">capacitor.config.ts</code>,{' '}
          <code className="font-mono text-slate-800">twa-manifest.json</code>,{' '}
          <code className="font-mono text-slate-800">.github/workflows/android-apk.yml</code>, and{' '}
          <code className="font-mono text-slate-800">APK_BUILD_GUIDE.md</code>.
        </div>
      </section>

      {/* Tekton Elevators Directory */}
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
            <a
              href="mailto:info@tektonelevators.com"
              className="hover:underline"
            >
              info@tektonelevators.com
            </a>
          </div>
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-slate-400" />
            <span>+91 89254 48131 / +91 95001 58530</span>
          </div>
          <div className="text-xs text-slate-500">
            Currency: INR (₹, Indian lakh/crore formatting) • Timezone: IST
          </div>
        </div>
      </section>
    </div>
  );
}
