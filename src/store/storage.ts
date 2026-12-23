import { BridgeConfig, SheetConnection } from '../types';

const SHEET_CONN_KEY = 'tekton_sheet_conn_v1';
const BRIDGE_CONN_KEY = 'tekton_bridge_conn_v1';
const READ_NOTIFS_KEY = 'tekton_read_notifs_v1';
const BROWSER_ALERTS_KEY = 'tekton_browser_alerts_v1';
const CUSTOM_LOGO_KEY = 'tekton_custom_logo_v1';
export const CUSTOM_LOGO_EVENT = 'tekton-logo-updated';

export function loadBridgeConnection(): BridgeConfig {
  try {
    const raw = localStorage.getItem(BRIDGE_CONN_KEY);
    if (!raw) return { configured: false, webAppUrl: '', hasSecret: false };
    const parsed = JSON.parse(raw) as Partial<BridgeConfig>;
    if (!parsed.webAppUrl || typeof parsed.webAppUrl !== 'string') {
      return { configured: false, webAppUrl: '', hasSecret: false };
    }
    return {
      configured: true,
      webAppUrl: parsed.webAppUrl,
      hasSecret: false,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  } catch {
    return { configured: false, webAppUrl: '', hasSecret: false };
  }
}

export function saveBridgeConnection(cfg: BridgeConfig | null): void {
  try {
    if (!cfg || !cfg.configured || !cfg.webAppUrl) {
      localStorage.removeItem(BRIDGE_CONN_KEY);
      return;
    }
    // Persist only the non-sensitive Web App URL metadata (never BRIDGE_KEY secrets).
    localStorage.setItem(
      BRIDGE_CONN_KEY,
      JSON.stringify({
        configured: true,
        webAppUrl: cfg.webAppUrl,
        updatedAt: cfg.updatedAt || new Date().toISOString(),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadSheetConnection(): SheetConnection | null {
  try {
    const raw = localStorage.getItem(SHEET_CONN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SheetConnection>;
    if (!parsed.spreadsheetId || !parsed.leadsTabName || !parsed.auditTabName) {
      return null;
    }
    return {
      spreadsheetId: parsed.spreadsheetId,
      spreadsheetTitle: parsed.spreadsheetTitle || 'Tekton Elevators — Leads & Audit Log',
      spreadsheetUrl:
        parsed.spreadsheetUrl ||
        `https://docs.google.com/spreadsheets/d/${parsed.spreadsheetId}/edit`,
      leadsTabName: parsed.leadsTabName,
      auditTabName: parsed.auditTabName,
      lastSyncedAt: parsed.lastSyncedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveSheetConnection(conn: SheetConnection | null): void {
  try {
    if (!conn) {
      localStorage.removeItem(SHEET_CONN_KEY);
      return;
    }
    localStorage.setItem(SHEET_CONN_KEY, JSON.stringify(conn));
  } catch {
    // ignore storage quota errors
  }
}

export function loadReadNotificationIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_NOTIFS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

export function saveReadNotificationIds(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // ignore storage quota errors
  }
}

export function loadBrowserAlertsPreference(): boolean {
  try {
    return localStorage.getItem(BROWSER_ALERTS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveBrowserAlertsPreference(enabled: boolean): void {
  try {
    localStorage.setItem(BROWSER_ALERTS_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore
  }
}

export function loadCustomLogoUrl(): string | null {
  try {
    return localStorage.getItem(CUSTOM_LOGO_KEY) || null;
  } catch {
    return null;
  }
}

export function saveCustomLogoUrl(dataUrl: string | null): void {
  try {
    if (!dataUrl) {
      localStorage.removeItem(CUSTOM_LOGO_KEY);
    } else {
      localStorage.setItem(CUSTOM_LOGO_KEY, dataUrl);
    }
    window.dispatchEvent(new Event(CUSTOM_LOGO_EVENT));
  } catch {
    // ignore quota error
  }
}

export function makeId(prefix = 'tk'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
