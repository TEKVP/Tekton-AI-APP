import { User } from 'firebase/auth';
import {
  Bell,
  Bot,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AiIntakeView } from './components/AiIntakeView';
import { AuditLogView } from './components/AuditLogView';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { DashboardView } from './components/DashboardView';
import { LoginScreen } from './components/LoginScreen';
import { NotificationsView } from './components/NotificationsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SheetSettingsView } from './components/SheetSettingsView';
import SheetSetupPanel from './components/SheetSetupPanel';
import { TektonLeadDetailView } from './components/TektonLeadDetailView';
import TektonLeadForm from './components/TektonLeadForm';
import TektonLeadsView from './components/TektonLeadsView';
import TektonLogo from './components/TektonLogo';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout as googleLogout,
} from './services/auth';
import {
  changeAdminCredentials,
  CrmApiError,
  disconnectBridge,
  fetchAuthStatus,
  fetchBridgeConfig,
  loginWithCredentials,
  logoutSession,
  mutateViaBridge,
  saveBridgeConfig,
  setupAdminCredentials,
  syncViaBridge,
} from './services/crmApi';
import {
  appendLeadAndAudit,
  connectAndEnsureSpreadsheet,
  createTektonSpreadsheet,
  deleteLeadRowAndAudit,
  fetchSheetData,
  SheetsApiError,
  updateLeadAndAudit,
} from './services/googleSheets';
import {
  loadBrowserAlertsPreference,
  loadReadNotificationIds,
  loadSheetConnection,
  makeId,
  saveBrowserAlertsPreference,
  saveReadNotificationIds,
  saveSheetConnection,
} from './store/storage';
import {
  AppNotification,
  AuditLogEntry,
  BridgeConfig,
  SheetConnection,
  TektonLead,
  TektonLeadStatus,
  TektonView,
} from './types';
import {
  diffLeadChanges,
  formatIstTimestamp,
  generateTektonLeadId,
  todayIsoDate,
} from './utils/tekton';

interface PendingConfirm {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  destructive?: boolean;
  execute: () => Promise<void>;
}

const VIEW_TITLES: Record<TektonView, string> = {
  dashboard: 'Executive Dashboard',
  leads: 'Leads',
  new_lead: 'New Lead',
  lead_detail: 'Lead Details',
  ai_intake: 'AI Intake & Channels',
  audit: 'Audit Log',
  notifications: 'Notifications',
  settings: 'Settings & Credentials',
};

export default function App() {
  // --- CRM Username / Password Auth State ---
  const [authLoading, setAuthLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [envOverride, setEnvOverride] = useState(false);
  const [crmUsername, setCrmUsername] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // --- Two-Way Apps Script Bridge State ---
  const [bridgeConfig, setBridgeConfig] = useState<BridgeConfig>({
    configured: false,
    webAppUrl: '',
    hasSecret: false,
  });
  const [bridgeBusy, setBridgeBusy] = useState(false);
  const [bridgeLastSyncedAt, setBridgeLastSyncedAt] = useState<string | undefined>(undefined);

  // --- Optional Direct Google OAuth State ---
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [sheetConnection, setSheetConnection] = useState<SheetConnection | null>(() =>
    loadSheetConnection()
  );
  const [showSheetSetup, setShowSheetSetup] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  // --- Workspace Data ---
  const [leads, setLeads] = useState<TektonLead[]>([]);
  const [audits, setAudits] = useState<AuditLogEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [activeView, setActiveView] = useState<TektonView>('dashboard');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const [editingLead, setEditingLead] = useState<TektonLead | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [sessionNotifications, setSessionNotifications] = useState<AppNotification[]>([]);
  const [readNotifIds, setReadNotifIds] = useState<Set<string>>(() =>
    loadReadNotificationIds()
  );
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState<boolean>(() =>
    loadBrowserAlertsPreference()
  );

  const toastTimerRef = useRef<number | null>(null);
  const isGoogleSignedIn = Boolean(googleUser && getAccessToken());

  const syncMode: 'none' | 'bridge' | 'oauth' = bridgeConfig.configured
    ? 'bridge'
    : isGoogleSignedIn && sheetConnection
    ? 'oauth'
    : 'none';

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const pushNotification = useCallback(
    (item: Omit<AppNotification, 'id' | 'timestamp' | 'read'>) => {
      const next: AppNotification = {
        ...item,
        id: makeId('notif'),
        timestamp: formatIstTimestamp(),
        read: false,
      };
      setSessionNotifications((prev) => [next, ...prev].slice(0, 60));

      if (
        browserAlertsEnabled &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`Tekton Elevators — ${item.title}`, { body: item.message });
        } catch {
          // ignore desktop alert error
        }
      }
    },
    [browserAlertsEnabled]
  );

  // Check initial auth setup status on boot
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const status = await fetchAuthStatus();
        if (!active) return;
        setNeedsSetup(status.needsSetup);
        setEnvOverride(status.envOverride);
      } catch {
        // Keep setup screen safe fallback
      } finally {
        if (active) setAuthLoading(false);
      }
    })();

    const unsubGoogle = initAuth(
      (authedUser) => setGoogleUser(authedUser),
      () => setGoogleUser(null)
    );
    return () => {
      active = false;
      unsubGoogle();
    };
  }, []);

  const handleCrmError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof CrmApiError && err.status === 401) {
        setCrmUsername(null);
        setAuthError('Your session expired. Please sign in again.');
        return;
      }
      if (err instanceof SheetsApiError && err.status === 401) {
        clearAccessToken();
        setGoogleUser(null);
        showToast('err', 'Google Sheets OAuth session expired. Reconnect in Settings.');
        return;
      }
      const message = err instanceof Error ? err.message : fallback;
      setDataError(message);
      showToast('err', message);
    },
    [showToast]
  );

  const performSync = useCallback(
    async (
      mode: 'bridge' | 'oauth',
      silent = false,
      connOverride?: SheetConnection,
      rethrow = false
    ) => {
      setLoadingData(true);
      setDataError(null);
      try {
        if (mode === 'bridge') {
          const res = await syncViaBridge();
          setLeads(res.leads);
          setAudits(res.audits);
          setBridgeLastSyncedAt(new Date().toISOString());
          if (!silent) {
            showToast('ok', `Two-way synced ${res.leads.length} leads from Google Sheet.`);
          }
        } else {
          const conn = connOverride || sheetConnection;
          const token = getAccessToken();
          if (!conn || !token) return;
          const res = await fetchSheetData(token, conn);
          setLeads(res.leads);
          setAudits(res.audits);
          const updated: SheetConnection = { ...conn, lastSyncedAt: new Date().toISOString() };
          setSheetConnection(updated);
          saveSheetConnection(updated);
          if (!silent) {
            showToast('ok', `Two-way synced ${res.leads.length} leads from Google Sheet.`);
          }
        }
      } catch (err) {
        handleCrmError(err, 'Failed to sync data from Google Sheets.');
        if (rethrow) throw err;
      } finally {
        setLoadingData(false);
      }
    },
    [handleCrmError, sheetConnection, showToast]
  );

  const syncNow = useCallback(
    async (silent = false) => {
      if (syncMode === 'none') return;
      await performSync(syncMode, silent);
    },
    [performSync, syncMode]
  );

  // After CRM login, fetch server bridge configuration and auto-sync if configured
  useEffect(() => {
    if (!crmUsername) return;
    let active = true;
    (async () => {
      try {
        const cfg = await fetchBridgeConfig();
        if (!active) return;
        setBridgeConfig(cfg);
        if (cfg.configured) {
          await performSync('bridge', true);
        } else if (isGoogleSignedIn && sheetConnection) {
          await performSync('oauth', true, sheetConnection);
        }
      } catch (err) {
        if (active) handleCrmError(err, 'Could not load sync configuration.');
      }
    })();
    return () => {
      active = false;
    };
  }, [crmUsername]); // eslint-disable-line react-hooks/exhaustive-deps

  // Background two-way auto-sync every 45s while tab is visible so direct Sheet edits flow in
  useEffect(() => {
    if (!crmUsername || syncMode === 'none') return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void performSync(syncMode, true);
      }
    }, 45000);
    return () => window.clearInterval(id);
  }, [crmUsername, performSync, syncMode]);

  // --- CRM Auth Handlers ---
  const handleSetup = async (username: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await setupAdminCredentials(username, password);
      setNeedsSetup(false);
      setEnvOverride(Boolean(res.envOverride));
      setCrmUsername(res.username);
      setActiveView('dashboard');
      showToast('ok', 'Admin login created. Welcome to Tekton Elevators CRM.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (username: string, password: string) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      const res = await loginWithCredentials(username, password);
      setEnvOverride(Boolean(res.envOverride));
      setCrmUsername(res.username);
      setActiveView('dashboard');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Invalid username or password.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleChangeCredentials = async (
    currentPassword: string,
    newUsername: string,
    newPassword: string
  ) => {
    const res = await changeAdminCredentials(currentPassword, newUsername, newPassword);
    setCrmUsername(res.username);
    showToast('ok', 'Login credentials updated.');
  };

  const handleCrmLogout = async () => {
    await logoutSession();
    setCrmUsername(null);
    setLeads([]);
    setAudits([]);
    setSessionNotifications([]);
    setSelectedLeadId(null);
    setEditingLead(null);
    setShowSheetSetup(false);
    setAuthError(null);
    setActiveView('dashboard');
  };

  // --- Bridge Handlers ---
  const handleSaveBridge = async (webAppUrl: string, sharedSecret: string) => {
    setBridgeBusy(true);
    try {
      const cfg = await saveBridgeConfig(webAppUrl, sharedSecret);
      setBridgeConfig(cfg);
      await performSync('bridge', false, undefined, true);
    } finally {
      setBridgeBusy(false);
    }
  };

  const handleDisconnectBridge = async () => {
    setBridgeBusy(true);
    try {
      await disconnectBridge();
      setBridgeConfig({ configured: false, webAppUrl: '', hasSecret: false });
      setBridgeLastSyncedAt(undefined);
      if (!(isGoogleSignedIn && sheetConnection)) {
        setLeads([]);
        setAudits([]);
      }
      showToast('ok', 'Disconnected Apps Script bridge.');
    } catch (err) {
      handleCrmError(err, 'Could not disconnect bridge.');
    } finally {
      setBridgeBusy(false);
    }
  };

  // --- Optional Google OAuth Handlers ---
  const handleGoogleLogin = async () => {
    setIsGoogleSigningIn(true);
    try {
      const { user } = await googleSignIn();
      setGoogleUser(user);
      if (sheetConnection && !bridgeConfig.configured) {
        await performSync('oauth', true, sheetConnection);
      } else if (!sheetConnection) {
        setShowSheetSetup(true);
      }
      showToast('ok', `Google connected: ${user.email || 'Account'}`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Google Sign-In cancelled.');
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleLogout();
    setGoogleUser(null);
    setShowSheetSetup(false);
    if (!bridgeConfig.configured) {
      setLeads([]);
      setAudits([]);
    }
    showToast('ok', 'Disconnected Google account.');
  };

  const handleCreateSpreadsheet = async (title: string) => {
    const token = getAccessToken();
    if (!token) return;
    setSetupBusy(true);
    setSetupError(null);
    try {
      const conn = await createTektonSpreadsheet(token, title);
      setSheetConnection(conn);
      saveSheetConnection(conn);
      setShowSheetSetup(false);
      setLeads([]);
      setAudits([]);
      setActiveView('dashboard');
      showToast('ok', `Created Google Sheet "${conn.spreadsheetTitle}".`);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Could not create Google Sheet.');
    } finally {
      setSetupBusy(false);
    }
  };

  const handleConnectExistingSpreadsheet = async (spreadsheetId: string) => {
    const token = getAccessToken();
    if (!token) return;
    setSetupBusy(true);
    setSetupError(null);
    try {
      const conn = await connectAndEnsureSpreadsheet(token, spreadsheetId);
      setSheetConnection(conn);
      saveSheetConnection(conn);
      setShowSheetSetup(false);
      await performSync('oauth', true, conn);
      setActiveView('dashboard');
      showToast('ok', `Connected to "${conn.spreadsheetTitle}".`);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Could not connect spreadsheet.');
    } finally {
      setSetupBusy(false);
    }
  };

  const handleSwitchSheet = () => {
    setSheetConnection(null);
    saveSheetConnection(null);
    setShowSheetSetup(isGoogleSignedIn);
    if (!bridgeConfig.configured) {
      setLeads([]);
      setAudits([]);
    }
  };

  // --- Two-Way Lead CRUD ---
  const ensureConnectedForWrite = (): boolean => {
    if (syncMode === 'none') {
      setActiveView('settings');
      showToast(
        'err',
        'Connect your Google Sheet (Apps Script Bridge or Google OAuth) in Settings before saving leads.'
      );
      return false;
    }
    return true;
  };

  const createLead = async (lead: TektonLead, isAiIntake = false) => {
    if (!ensureConnectedForWrite()) return;
    setSaving(true);
    setDataError(null);
    try {
      const audit: AuditLogEntry = {
        id: makeId('aud'),
        timestamp: lead.createdAt,
        leadId: lead.id,
        customerLabel: lead.companyOrProject || lead.customerName,
        action: isAiIntake ? 'AI Intake' : 'Created',
        summary: `New ${lead.liftType} inquiry (${lead.floors}, ${lead.city || 'location TBD'}) via ${lead.source}.`,
        changedBy: crmUsername || 'Admin',
        source: lead.source,
      };
      let savedLead: TektonLead = lead;

      if (syncMode === 'bridge') {
        const res = await mutateViaBridge({ action: 'create', lead, audit });
        savedLead = { ...lead, rowNumber: res.rowNumber };
        setBridgeLastSyncedAt(new Date().toISOString());
      } else {
        const token = getAccessToken();
        if (!token || !sheetConnection) throw new Error('Google Sheet connection lost.');
        const rowNumber = await appendLeadAndAudit(token, sheetConnection, lead, audit);
        savedLead = { ...lead, rowNumber };
      }

      setLeads((prev) => [savedLead, ...prev]);
      setAudits((prev) => [audit, ...prev]);
      setSelectedLeadId(savedLead.id);
      setEditingLead(null);
      setActiveView('lead_detail');
      pushNotification({
        title: isAiIntake ? 'New AI Chatbot Lead' : 'New Lead Added',
        message: `${savedLead.customerName} (${savedLead.source}) — ${savedLead.liftType}`,
        leadId: savedLead.id,
        kind: 'new_lead',
      });
      showToast('ok', `Lead ${savedLead.id} saved to Google Sheet.`);
    } catch (err) {
      handleCrmError(err, 'Failed to save lead to Google Sheet.');
    } finally {
      setSaving(false);
    }
  };

  const persistUpdate = async (updatedLead: TektonLead, audit: AuditLogEntry) => {
    if (syncMode === 'bridge') {
      await mutateViaBridge({ action: 'update', lead: updatedLead, audit });
      setBridgeLastSyncedAt(new Date().toISOString());
    } else {
      const token = getAccessToken();
      if (!token || !sheetConnection) throw new Error('Google Sheet connection lost.');
      await updateLeadAndAudit(token, sheetConnection, updatedLead, audit);
    }
  };

  const handleLeadFormSubmit = async (
    data: Omit<TektonLead, 'id' | 'rowNumber' | 'createdAt' | 'updatedAt' | 'lastAction'>,
    existingLead?: TektonLead
  ) => {
    const now = formatIstTimestamp();
    if (!existingLead) {
      const newLead: TektonLead = {
        id: generateTektonLeadId(),
        createdAt: now,
        updatedAt: now,
        ...data,
        lastAction: `Created via ${data.source}`,
      };
      await createLead(newLead, false);
      return;
    }

    const updatedLead: TektonLead = {
      ...existingLead,
      ...data,
      updatedAt: now,
      lastAction: `Edited by ${crmUsername || 'Admin'}`,
    };
    const changes = diffLeadChanges(existingLead, updatedLead);
    if (changes.length === 0) {
      setEditingLead(null);
      setActiveView('lead_detail');
      showToast('ok', 'No changes to save.');
      return;
    }

    setPendingConfirm({
      title: `Update lead ${existingLead.id}?`,
      description: `This writes updated fields for ${existingLead.customerName} to Google Sheets and logs the change in AuditLog.`,
      details: changes,
      confirmLabel: 'Confirm Update',
      execute: async () => {
        if (!ensureConnectedForWrite()) {
          setPendingConfirm(null);
          return;
        }
        setSaving(true);
        try {
          const audit: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: now,
            leadId: updatedLead.id,
            customerLabel: updatedLead.companyOrProject || updatedLead.customerName,
            action: 'Updated',
            summary: changes.join('; '),
            changedBy: crmUsername || 'Admin',
            source: 'Tekton CRM',
          };
          await persistUpdate(updatedLead, audit);
          setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
          setAudits((prev) => [audit, ...prev]);
          setEditingLead(null);
          setSelectedLeadId(updatedLead.id);
          setActiveView('lead_detail');
          pushNotification({
            title: 'Lead Updated',
            message: `${updatedLead.customerName}: ${changes[0]}`,
            leadId: updatedLead.id,
            kind: 'updated',
          });
          showToast('ok', `Updated ${updatedLead.id} in Google Sheet.`);
        } catch (err) {
          handleCrmError(err, 'Failed to update lead.');
        } finally {
          setSaving(false);
          setPendingConfirm(null);
        }
      },
    });
  };

  const requestStatusChange = (lead: TektonLead, nextStatus: TektonLeadStatus) => {
    if (lead.status === nextStatus) return;
    const now = formatIstTimestamp();
    setPendingConfirm({
      title: `Change status to "${nextStatus}"?`,
      description: `Update ${lead.customerName} (${lead.id}) from "${lead.status}" to "${nextStatus}" in Google Sheets.`,
      details: [`Status: ${lead.status} → ${nextStatus}`],
      confirmLabel: 'Confirm Status Change',
      execute: async () => {
        if (!ensureConnectedForWrite()) {
          setPendingConfirm(null);
          return;
        }
        setSaving(true);
        try {
          const updatedLead: TektonLead = {
            ...lead,
            status: nextStatus,
            updatedAt: now,
            lastAction: `Status → ${nextStatus}`,
          };
          const audit: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: now,
            leadId: lead.id,
            customerLabel: lead.companyOrProject || lead.customerName,
            action: 'Status Changed',
            summary: `Status: ${lead.status} → ${nextStatus}`,
            changedBy: crmUsername || 'Admin',
            source: 'Tekton CRM',
          };
          await persistUpdate(updatedLead, audit);
          setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
          setAudits((prev) => [audit, ...prev]);
          pushNotification({
            title: 'Status Updated',
            message: `${lead.customerName} moved to ${nextStatus}`,
            leadId: lead.id,
            kind: 'status_change',
          });
          showToast('ok', `${lead.id} marked as ${nextStatus}.`);
        } catch (err) {
          handleCrmError(err, 'Could not update lead status.');
        } finally {
          setSaving(false);
          setPendingConfirm(null);
        }
      },
    });
  };

  const requestAddNote = (lead: TektonLead, noteText: string) => {
    const now = formatIstTimestamp();
    const formattedLine = `[${now}] ${noteText}`;
    const nextNotes = lead.notes ? `${formattedLine}\n${lead.notes}` : formattedLine;
    setPendingConfirm({
      title: `Add note to ${lead.id}?`,
      description: `Append this follow-up note to ${lead.customerName} in Google Sheets and record it in AuditLog.`,
      details: [noteText],
      confirmLabel: 'Save Note',
      execute: async () => {
        if (!ensureConnectedForWrite()) {
          setPendingConfirm(null);
          return;
        }
        setSaving(true);
        try {
          const updatedLead: TektonLead = {
            ...lead,
            notes: nextNotes,
            updatedAt: now,
            lastAction: 'Note added',
          };
          const audit: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: now,
            leadId: lead.id,
            customerLabel: lead.companyOrProject || lead.customerName,
            action: 'Note Added',
            summary: noteText,
            changedBy: crmUsername || 'Admin',
            source: 'Tekton CRM',
          };
          await persistUpdate(updatedLead, audit);
          setLeads((prev) => prev.map((l) => (l.id === updatedLead.id ? updatedLead : l)));
          setAudits((prev) => [audit, ...prev]);
          showToast('ok', `Note saved for ${lead.id}.`);
        } catch (err) {
          handleCrmError(err, 'Failed to save note.');
        } finally {
          setSaving(false);
          setPendingConfirm(null);
        }
      },
    });
  };

  const requestDeleteLead = (lead: TektonLead) => {
    const now = formatIstTimestamp();
    setPendingConfirm({
      title: `Delete lead ${lead.id}?`,
      description: `This permanently deletes the row for ${lead.customerName} from Google Sheets. A deletion entry stays in AuditLog.`,
      destructive: true,
      confirmLabel: 'Delete from Sheet',
      execute: async () => {
        if (!ensureConnectedForWrite()) {
          setPendingConfirm(null);
          return;
        }
        setSaving(true);
        try {
          const audit: AuditLogEntry = {
            id: makeId('aud'),
            timestamp: now,
            leadId: lead.id,
            customerLabel: lead.companyOrProject || lead.customerName,
            action: 'Deleted',
            summary: `Deleted ${lead.customerName} (${lead.phone}, ${lead.liftType}).`,
            changedBy: crmUsername || 'Admin',
            source: 'Tekton CRM',
          };
          if (syncMode === 'bridge') {
            await mutateViaBridge({ action: 'delete', leadId: lead.id, audit });
            setBridgeLastSyncedAt(new Date().toISOString());
          } else {
            const token = getAccessToken();
            if (!token || !sheetConnection) throw new Error('Google Sheet connection lost.');
            await deleteLeadRowAndAudit(token, sheetConnection, lead, audit);
          }
          setLeads((prev) => prev.filter((l) => l.id !== lead.id));
          setAudits((prev) => [audit, ...prev]);
          if (selectedLeadId === lead.id) {
            setSelectedLeadId(null);
            setActiveView('leads');
          }
          void syncNow(true);
          showToast('ok', `Deleted ${lead.id} from Google Sheet.`);
        } catch (err) {
          handleCrmError(err, 'Failed to delete lead row.');
        } finally {
          setSaving(false);
          setPendingConfirm(null);
        }
      },
    });
  };

  const allNotifications = useMemo<AppNotification[]>(() => {
    const today = todayIsoDate();
    const overdue: AppNotification[] = leads
      .filter(
        (l) =>
          l.status !== 'Won' &&
          l.status !== 'Lost' &&
          Boolean(l.nextFollowUp) &&
          l.nextFollowUp < today
      )
      .map((l) => ({
        id: `overdue-${l.id}-${l.nextFollowUp}`,
        title: `Overdue Follow-up: ${l.customerName}`,
        message: `${l.liftType} (${l.id}) was due for follow-up on ${l.nextFollowUp}.`,
        timestamp: `Due ${l.nextFollowUp}`,
        read: false,
        leadId: l.id,
        kind: 'follow_up' as const,
      }));

    return [...sessionNotifications, ...overdue].map((n) => ({
      ...n,
      read: n.read || readNotifIds.has(n.id),
    }));
  }, [leads, sessionNotifications, readNotifIds]);

  const unreadCount = allNotifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    const next = new Set(readNotifIds);
    allNotifications.forEach((n) => next.add(n.id));
    setReadNotifIds(next);
    saveReadNotificationIds(next);
  };

  const handleOpenNotification = (notif: AppNotification) => {
    const next = new Set(readNotifIds);
    next.add(notif.id);
    setReadNotifIds(next);
    saveReadNotificationIds(next);
    if (notif.leadId && leads.some((l) => l.id === notif.leadId)) {
      setSelectedLeadId(notif.leadId);
      setActiveView('lead_detail');
    }
  };

  const handleToggleBrowserAlerts = (enabled: boolean) => {
    setBrowserAlertsEnabled(enabled);
    saveBrowserAlertsPreference(enabled);
  };

  const selectedLead = useMemo(
    () => leads.find((l) => l.id === selectedLeadId) || null,
    [leads, selectedLeadId]
  );

  const navigate = (view: TektonView) => {
    if (view === 'new_lead') setEditingLead(null);
    setShowSheetSetup(false);
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  // --- Initial Boot Spinner ---
  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#082447] text-white">
        <TektonLogo variant="light" size="md" />
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#E6B15C]" />
          Loading Tekton Elevators CRM...
        </div>
      </div>
    );
  }

  // --- Secure Login / First-Run Setup Gate ---
  if (!crmUsername) {
    return (
      <LoginScreen
        needsSetup={needsSetup}
        busy={authBusy}
        error={authError}
        onLogin={handleLogin}
        onSetup={handleSetup}
      />
    );
  }

  const navItems: Array<{
    id: TektonView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'leads', label: 'Leads', icon: ListChecks },
    { id: 'new_lead', label: 'New Lead', icon: Plus },
    { id: 'ai_intake', label: 'AI Intake', icon: Bot },
    { id: 'audit', label: 'Audit Log', icon: History },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#082447] text-white">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="text-left focus:outline-none"
            aria-label="Tekton Elevators dashboard"
          >
            <TektonLogo variant="light" size="md" />
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
            className="rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <nav className="space-y-1 p-3" aria-label="Primary navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              !showSheetSetup &&
              (activeView === item.id ||
                (item.id === 'leads' && activeView === 'lead_detail'));
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-[#C88A36]/20 text-[#F1C274]'
                    : 'text-slate-200 hover:bg-white/8 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="rounded bg-[#C88A36] px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#082447]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Signed-in CRM Operator Footer */}
      <div className="border-t border-white/10 p-4">
        <p className="truncate text-xs font-semibold text-white">{crmUsername}</p>
        <p className="mt-0.5 truncate text-[11px] text-slate-300">
          {syncMode === 'bridge'
            ? 'Two-way Apps Script Sync'
            : syncMode === 'oauth'
            ? sheetConnection?.spreadsheetTitle || 'Google Sheets OAuth'
            : 'No Google Sheet connected'}
        </p>
        <button
          type="button"
          onClick={() => void handleCrmLogout()}
          className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-white/20 text-xs font-medium text-slate-100 hover:bg-white/10"
        >
          <LogOut className="h-3.5 w-3.5" />
          Lock / Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Desktop Sticky Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="lg:hidden">
              <TektonLogo variant="dark" size="sm" />
            </div>
            <h1 className="hidden truncate text-lg font-semibold tracking-tight text-slate-900 lg:block">
              {showSheetSetup ? 'Connect Google Sheet' : VIEW_TITLES[activeView]}
            </h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <PWAInstallButton compact />
            </div>
            {syncMode !== 'none' && (
              <button
                type="button"
                onClick={() => void syncNow(false)}
                disabled={loadingData}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-50 sm:px-3"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
                <span className="hidden md:inline">Sync Sheet</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label="View notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C88A36] px-1 font-mono text-[10px] font-bold text-[#082447]">
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('new_lead')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#082447] px-3 text-sm font-medium text-white whitespace-nowrap hover:bg-[#0D3260] sm:px-3.5"
            >
              <Plus className="h-4 w-4 text-[#E6B15C]" />
              <span className="hidden sm:inline">New Lead</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <h1 className="mb-4 text-xl font-semibold tracking-tight text-slate-900 lg:hidden">
            {showSheetSetup ? 'Connect Google Sheet' : VIEW_TITLES[activeView]}
          </h1>

          {toast &&
            !(
              toast.kind === 'err' &&
              dataError &&
              syncMode !== 'none' &&
              toast.text === dataError
            ) && (
            <div
              role="status"
              className={`mb-4 flex items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-sm ${
                toast.kind === 'err'
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-800'
              }`}
            >
              <span>{toast.text}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="opacity-70 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {dataError && syncMode !== 'none' && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => void syncNow(false)}
                className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-3 py-1 text-xs font-medium text-rose-800 hover:bg-rose-50"
              >
                <RefreshCw className="h-3 w-3" />
                Retry Sync
              </button>
            </div>
          )}

          {showSheetSetup && isGoogleSignedIn ? (
            <SheetSetupPanel
              onCreateNew={handleCreateSpreadsheet}
              onConnectExisting={handleConnectExistingSpreadsheet}
              isBusy={setupBusy}
              error={setupError}
            />
          ) : activeView === 'dashboard' ? (
            <DashboardView
              leads={leads}
              audits={audits}
              syncMode={syncMode}
              sheetTitle={
                syncMode === 'bridge'
                  ? 'Google Sheets (Two-Way Bridge)'
                  : sheetConnection?.spreadsheetTitle
              }
              sheetUrl={sheetConnection?.spreadsheetUrl}
              lastSyncedAt={
                syncMode === 'bridge' ? bridgeLastSyncedAt : sheetConnection?.lastSyncedAt
              }
              syncing={loadingData}
              onSync={() => void syncNow(false)}
              onOpenSettings={() => navigate('settings')}
              onNewLead={() => navigate('new_lead')}
              onViewAllLeads={() => navigate('leads')}
              onViewAudit={() => navigate('audit')}
              onOpenLead={(lead) => {
                setSelectedLeadId(lead.id);
                setActiveView('lead_detail');
              }}
            />
          ) : activeView === 'leads' ? (
            <TektonLeadsView
              leads={leads}
              sheetConnection={syncMode === 'oauth' ? sheetConnection : null}
              isLoading={loadingData}
              onRefresh={() =>
                syncMode === 'none' ? navigate('settings') : void syncNow(false)
              }
              onNewLead={() => navigate('new_lead')}
              onOpenLead={(lead) => {
                setSelectedLeadId(lead.id);
                setActiveView('lead_detail');
              }}
              onRequestStatusChange={requestStatusChange}
              onRequestDeleteLead={requestDeleteLead}
            />
          ) : activeView === 'new_lead' ? (
            <TektonLeadForm
              initialLead={editingLead}
              isSaving={saving}
              onCancel={() =>
                editingLead ? setActiveView('lead_detail') : setActiveView('leads')
              }
              onSubmit={handleLeadFormSubmit}
            />
          ) : activeView === 'lead_detail' && selectedLead ? (
            <TektonLeadDetailView
              lead={selectedLead}
              audits={audits}
              busy={saving}
              onBack={() => setActiveView('leads')}
              onEdit={() => {
                setEditingLead(selectedLead);
                setActiveView('new_lead');
              }}
              onRequestStatusChange={(nextStatus) =>
                requestStatusChange(selectedLead, nextStatus)
              }
              onRequestAddNote={(note) => requestAddNote(selectedLead, note)}
              onRequestDelete={() => requestDeleteLead(selectedLead)}
            />
          ) : activeView === 'ai_intake' ? (
            <AiIntakeView
              sheetConnection={sheetConnection}
              userEmail={crmUsername}
              busy={saving}
              onSaveAiLead={(lead) => createLead(lead, true)}
            />
          ) : activeView === 'audit' ? (
            <AuditLogView
              audits={audits}
              sheetConnection={syncMode === 'oauth' ? sheetConnection : null}
              loading={loadingData}
              onSync={() =>
                syncMode === 'none' ? navigate('settings') : void syncNow(false)
              }
              onOpenLeadId={(leadId) => {
                if (leads.some((l) => l.id === leadId)) {
                  setSelectedLeadId(leadId);
                  setActiveView('lead_detail');
                }
              }}
            />
          ) : activeView === 'notifications' ? (
            <NotificationsView
              notifications={allNotifications}
              browserAlertsEnabled={browserAlertsEnabled}
              onToggleBrowserAlerts={handleToggleBrowserAlerts}
              onMarkAllRead={markAllRead}
              onOpenNotification={handleOpenNotification}
            />
          ) : (
            <SheetSettingsView
              crmUsername={crmUsername}
              envOverride={envOverride}
              onChangeCredentials={handleChangeCredentials}
              bridgeConfig={bridgeConfig}
              bridgeBusy={bridgeBusy}
              onSaveBridge={handleSaveBridge}
              onDisconnectBridge={handleDisconnectBridge}
              sheetConnection={sheetConnection}
              googleEmail={googleUser?.email || null}
              isGoogleSignedIn={isGoogleSignedIn}
              isGoogleSigningIn={isGoogleSigningIn}
              leadsCount={leads.length}
              auditsCount={audits.length}
              syncing={loadingData}
              onGoogleSignIn={() => void handleGoogleLogin()}
              onGoogleSignOut={() => void handleGoogleSignOut()}
              onSync={() => void syncNow(false)}
              onSwitchSheet={handleSwitchSheet}
              onOpenSheetSetup={() => setShowSheetSetup(true)}
              onCrmLogout={() => void handleCrmLogout()}
            />
          )}
        </main>
      </div>

      <OfflineIndicator />

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || ''}
        description={pendingConfirm?.description || ''}
        details={pendingConfirm?.details}
        confirmLabel={pendingConfirm?.confirmLabel || 'Confirm'}
        destructive={pendingConfirm?.destructive}
        busy={saving}
        onConfirm={() => {
          if (pendingConfirm) void pendingConfirm.execute();
        }}
        onCancel={() => {
          if (!saving) setPendingConfirm(null);
        }}
      />
    </div>
  );
}
