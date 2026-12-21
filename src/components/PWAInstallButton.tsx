import { Download, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  alwaysShowGuide?: boolean;
}

export function PWAInstallButton({
  compact = false,
  alwaysShowGuide = false,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled && !alwaysShowGuide) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  if (!isInstallable && !isIOS && !alwaysShowGuide) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={`inline-flex items-center gap-1.5 rounded-lg border font-medium whitespace-nowrap transition ${
          compact
            ? 'h-9 border-slate-200 bg-white px-2.5 text-xs text-slate-700 hover:bg-slate-50'
            : 'h-9 border-[#C88A36] bg-[#FBF4E6] px-3.5 text-sm text-[#7A4F14] hover:bg-[#F5E6C8]'
        }`}
      >
        {isInstallable ? (
          <>
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span>Install App</span>
          </>
        ) : (
          <>
            <Smartphone className="h-3.5 w-3.5 shrink-0" />
            <span>{isIOS ? 'Install on iPhone' : 'Install on Phone'}</span>
          </>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
        >
          <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2
                id="install-guide-title"
                className="text-base font-semibold text-slate-900"
              >
                Install Tekton Leads App (Free)
              </h2>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 px-5 py-5 text-sm text-slate-700">
              {isIOS ? (
                <ol className="list-decimal space-y-2 pl-5">
                  <li>Open this link in <strong>Safari</strong> on your iPhone or iPad.</li>
                  <li>Tap the <strong>Share</strong> button at the bottom toolbar.</li>
                  <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                  <li>Tap <strong>Add</strong> to launch Tekton Leads like a native app.</li>
                </ol>
              ) : (
                <ol className="list-decimal space-y-2 pl-5">
                  <li>Open this app URL in <strong>Chrome</strong> on your Android phone.</li>
                  <li>Tap the <strong>three-dot menu (⋮)</strong> in the top-right corner.</li>
                  <li>Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</li>
                  <li>Launch the <strong>Tekton Leads</strong> icon from your app drawer — zero cloud or Play Store cost.</li>
                </ol>
              )}

              <p className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                Need a standalone <strong>.apk</strong> file? Export the source code to GitHub
                and run the included free Android workflow (<code>.github/workflows/android-apk.yml</code>)
                or build locally with Capacitor + Android Studio (see <code>APK_BUILD_GUIDE.md</code>).
              </p>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="h-9 w-full rounded-lg bg-[#082447] text-sm font-medium text-white hover:bg-[#0D3260]"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
