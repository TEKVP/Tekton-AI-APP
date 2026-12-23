import { User } from 'firebase/auth';
import {
  Bell,
  Bot,
  FileSpreadsheet,
  History,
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
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { NotificationsView } from './components/NotificationsView';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SheetSettingsView } from './components/SheetSettingsView';
import SheetSetupPanel from './components/SheetSetupPanel';
import { SignInModal } from './components/SignInModal';
import { TektonLeadDetailView } from './components/TektonLeadDetailView';
import TektonLeadForm from './components/TektonLeadForm';
import TektonLeadsView from './components/TektonLeadsView';
import TektonLogo from './components/TektonLogo';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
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
  leads: 'Leads',
  new_lead: 'New Lead',
  lead_detail: 'Lead Details',
  ai_intake: 'AI Intake & Channels',
  audit: 'Audit Log',
  notifications: 'Notifications',
  settings: 'Brand & Sheet Settings',
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [signInReason, setSignInReason] = useState<string | undefined>(undefined);

  const [sheetConnection, setSheetConnection] = useState<SheetConnection | null>(() =>
    loadSheetConnection()
  );
  const [showSheetSetup, setShowSheetSetup] = useState(false);
  const [setupBusy, setSetupBusy] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [leads, setLeads] = useState<TektonLead[]>([]);
  const [audits, setAudits] = useState<AuditLogEntry[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [activeView, setActiveView] = useState<TektonView>('leads');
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
  const isNative = Boolean((window as any)?.Capacitor?.isNativePlatform?.());
  const isSignedIn = isNative ? Boolean(user) : Boolean(user && getAccessToken());

  const showToast = useCallback((kind: 'ok' | 'err', text: string) => {
    setToast({ kind, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const userEmail = user?.email || '';

  const openSignIn = useCallback((reason?: string) => {
    setSignInReason(reason);
    setAuthNotice(null);
    setSignInModalOpen(true);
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
          new Notification(`Tekton Elevators — ${item.title}`, {
            body: item.message,
          });
        } catch {
          // ignore desktop alert error
        }
      }
    },
    [browserAlertsEnabled]
  );

  const handleApiError = useCallback(
    (err: unknown, fallback: string) => {
      if (err instanceof SheetsApiError && err.status === 401) {
        clearAccessToken();
        setUser(null);
        openSignIn('Your Google Sheets session expired. Please sign in again to continue.');
        return;
      }
      const message = err instanceof Error ? err.message : fallback;
      setDataError(message);
      showToast('err', message);
    },
    [openSignIn, showToast]
  );

  const syncSheet = useCallback(
    async (conn: SheetConnection, silent = false) => {
      const token = getAccessToken();
      if (!token) return;
      setLoadingData(true);
      setDataError(null);
      try {
        const res = await fetchSheetData(token, conn);
        setLeads(res.leads);
        setAudits(res.audits);
        const updatedConn: SheetConnection = {
          ...conn,
          lastSyncedAt: new Date().toISOString(),
        };
        setSheetConnection(updatedConn);
        saveSheetConnection(updatedConn);
        if (!silent) {
          showToast('ok', `Synced ${res.leads.length} leads from Google Sheets.`);
        }
      } catch (err) {
        handleApiError(err, 'Failed to load data from Google Sheets.');
      } finally {
        setLoadingData(false);
      }
    },
    [handleApiError, showToast]
  );

  useEffect(() => {
    const unsub = initAuth(
      (authedUser) => {
        setUser(authedUser);
      },
      () => {
        setUser(null);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (user && sheetConnection && getAccessToken()) {
      void syncSheet(sheetConnection, true);
    }
  }, [user, sheetConnection?.spreadsheetId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLogin = async () => {
    if (isNative) {
      openSignIn();
      return;
    }
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const { user: signedInUser } = await googleSignIn();
      setUser(signedInUser);
      setSignInModalOpen(false);
      setSignInReason(undefined);
      if (sheetConnection) {
        void syncSheet(sheetConnection, true);
      } else {
        setShowSheetSetup(true);
      }
      showToast('ok', `Signed in as ${signedInUser.email || 'Google Account'}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In was cancelled.';
      setAuthNotice(msg);
      if (!signInModalOpen) {
        setSignInModalOpen(true);
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setLeads([]);
    setAudits([]);
    setSessionNotifications([]);
    setSelectedLeadId(null);
    setEditingLead(null);
    setShowSheetSetup(false);
    setActiveView('leads');
    setAuthNotice(null);
    showToast('ok', 'Signed out of Google Sheets.');
  };

  const handleCreateSpreadsheet = async (title: string) => {
    const token = getAccessToken();
    if (!token) {
      openSignIn('Sign in with Google to create a new spreadsheet.');
      return;
    }
    setSetupBusy(true);
    setSetupError(null);
    try {
      const conn = await createTektonSpreadsheet(token, title);
      setSheetConnection(conn);
      saveSheetConnection(conn);
      setShowSheetSetup(false);
      setLeads([]);
      setAudits([]);
      setActiveView('leads');
      showToast('ok', `Created Google Sheet "${conn.spreadsheetTitle}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not create Google Sheet.';
      setSetupError(msg);
      if (err instanceof SheetsApiError && err.status === 401) {
        handleApiError(err, msg);
      }
    } finally {
      setSetupBusy(false);
    }
  };

  const handleConnectExistingSpreadsheet = async (spreadsheetId: string) => {
    const token = getAccessToken();
    if (!token) {
      openSignIn('Sign in with Google to connect an existing spreadsheet.');
      return;
    }
    setSetupBusy(true);
    setSetupError(null);
    try {
      const conn = await connectAndEnsureSpreadsheet(token, spreadsheetId);
      setSheetConnection(conn);
      saveSheetConnection(conn);
      setShowSheetSetup(false);
      await syncSheet(conn, true);
      setActiveView('leads');
      showToast('ok', `Connected to "${conn.spreadsheetTitle}".`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not connect to that Google Sheet. Check the ID and sharing permissions.';
      setSetupError(msg);
      if (err instanceof SheetsApiError && err.status === 401) {
        handleApiError(err, msg);
      }
    } finally {
      setSetupBusy(false);
    }
  };

  const handleSwitchSheet = () => {
    setSheetConnection(null);
    saveSheetConnection(null);
    setLeads([]);
    setAudits([]);
    setSelectedLeadId(null);
    setEditingLead(null);
    setDataError(null);
    setShowSheetSetup(isSignedIn);
  };

  const createLeadInSheet = async (lead: TektonLead, isAiIntake = false) => {
    const token = getAccessToken();
    if (!token) {
      openSignIn('Sign in with Google to save this lead directly to your Google Sheet.');
      return;
    }
    if (!sheetConnection) {
      setShowSheetSetup(true);
      showToast('err', 'Connect or create a Google Sheet first to save this lead.');
      return;
    }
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
        changedBy: userEmail || 'Google Account',
        source: lead.source,
      };
      const rowNumber = await appendLeadAndAudit(token, sheetConnection, lead, audit);
      const savedLead: TektonLead = { ...lead, rowNumber };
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
      showToast('ok', `Lead ${savedLead.id} saved to Google Sheets.`);
    } catch (err) {
      handleApiError(err, 'Failed to save lead to Google Sheets.');
    } finally {
      setSaving(false);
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
      await createLeadInSheet(newLead, false);
      return;
    }

    const updatedLead: TektonLead = {
      ...existingLead,
      ...data,
      updatedAt: now,
      lastAction: `Edited by ${userEmail || 'Google Account'}`,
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
      description: `This will overwrite row data for ${existingLead.customerName} in Google Sheets and append an AuditLog entry.`,
      details: changes,
      confirmLabel: 'Confirm Update',
      execute: async () => {
        const token = getAccessToken();
        if (!token || !sheetConnection) {
          setPendingConfirm(null);
          openSignIn('Sign in with Google to update this lead.');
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
            changedBy: userEmail || 'Google Account',
            source: 'Tekton Web App',
          };
          await updateLeadAndAudit(token, sheetConnection, updatedLead, audit);
          setLeads((prev) =>
            prev.map((l) => (l.id === updatedLead.id ? updatedLead : l))
          );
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
          showToast('ok', `Updated ${updatedLead.id} and logged change.`);
        } catch (err) {
          handleApiError(err, 'Failed to update lead in Google Sheets.');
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
        const token = getAccessToken();
        if (!token || !sheetConnection) {
          setPendingConfirm(null);
          openSignIn('Sign in with Google to update lead status.');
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
            changedBy: userEmail || 'Google Account',
            source: 'Tekton Web App',
          };
          await updateLeadAndAudit(token, sheetConnection, updatedLead, audit);
          setLeads((prev) =>
            prev.map((l) => (l.id === updatedLead.id ? updatedLead : l))
          );
          setAudits((prev) => [audit, ...prev]);
          pushNotification({
            title: 'Status Updated',
            message: `${lead.customerName} moved to ${nextStatus}`,
            leadId: lead.id,
            kind: 'status_change',
          });
          showToast('ok', `${lead.id} marked as ${nextStatus}.`);
        } catch (err) {
          handleApiError(err, 'Could not update lead status.');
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
        const token = getAccessToken();
        if (!token || !sheetConnection) {
          setPendingConfirm(null);
          openSignIn('Sign in with Google to save notes.');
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
            changedBy: userEmail || 'Google Account',
            source: 'Tekton Web App',
          };
          await updateLeadAndAudit(token, sheetConnection, updatedLead, audit);
          setLeads((prev) =>
            prev.map((l) => (l.id === updatedLead.id ? updatedLead : l))
          );
          setAudits((prev) => [audit, ...prev]);
          showToast('ok', `Note saved for ${lead.id}.`);
        } catch (err) {
          handleApiError(err, 'Failed to save note.');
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
      description: `This permanently deletes the row for ${lead.customerName} from the "${sheetConnection?.leadsTabName}" tab. A deletion record will remain in AuditLog.`,
      destructive: true,
      confirmLabel: 'Delete from Sheet',
      execute: async () => {
        const token = getAccessToken();
        if (!token || !sheetConnection) {
          setPendingConfirm(null);
          openSignIn('Sign in with Google to delete a lead row.');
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
            summary: `Deleted ${lead.customerName} (${lead.phone}, ${lead.liftType}) from Leads tab.`,
            changedBy: userEmail || 'Google Account',
            source: 'Tekton Web App',
          };
          await deleteLeadRowAndAudit(token, sheetConnection, lead, audit);
          setLeads((prev) => prev.filter((l) => l.id !== lead.id));
          setAudits((prev) => [audit, ...prev]);
          if (selectedLeadId === lead.id) {
            setSelectedLeadId(null);
            setActiveView('leads');
          }
          void syncSheet(sheetConnection, true);
          showToast('ok', `Deleted ${lead.id} from Google Sheets.`);
        } catch (err) {
          handleApiError(err, 'Failed to delete lead row.');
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

  const navItems: Array<{
    id: TektonView;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'leads', label: 'Leads', icon: ListChecks },
    { id: 'new_lead', label: 'New Lead', icon: Plus },
    { id: 'ai_intake', label: 'AI Intake', icon: Bot },
    { id: 'audit', label: 'Audit Log', icon: History },
    { id: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { id: 'settings', label: 'Settings & Logo', icon: Settings },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between bg-[#082447] text-white">
      <div>
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          <button
            type="button"
            onClick={() => navigate('leads')}
            className="text-left focus:outline-none"
            aria-label="Tekton Elevators home"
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

      {/* Account / In-app Sign-In Footer */}
      <div className="border-t border-white/10 p-4">
        {isSignedIn ? (
          <>
            <p className="truncate text-xs font-medium text-white">{userEmail}</p>
            <p className="mt-0.5 truncate text-[11px] text-slate-300">
              {sheetConnection ? sheetConnection.spreadsheetTitle : 'No sheet connected'}
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-white/20 text-xs font-medium text-slate-100 hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </>
        ) : (
          <div className="space-y-2.5">
            <p className="text-[11px] leading-relaxed text-slate-300">
              Sign in to sync Tekton leads with your Google Sheet.
            </p>
            <GoogleSignInButton
              onClick={handleLogin}
              isSigningIn={isSigningIn}
              label="Sign in"
              fullWidth
              compact
            />
          </div>
        )}
      </div>
    </div>
  );

  const renderConnectGoogleCard = (contextText: string) => (
    <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
      <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
        <div className="max-w-xl space-y-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#082447] text-[#E6B15C]">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Connect Google Sheets
            </h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">{contextText}</p>
        </div>
        <div className="shrink-0">
          <GoogleSignInButton onClick={handleLogin} isSigningIn={isSigningIn} />
        </div>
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
            {!isSignedIn && (
              <GoogleSignInButton
                onClick={() => openSignIn()}
                isSigningIn={isSigningIn}
                label="Sign in"
                compact
              />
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

          {toast && (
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

          {dataError && sheetConnection && (
            <div
              role="alert"
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              <span>{dataError}</span>
              <button
                type="button"
                onClick={() => void syncSheet(sheetConnection)}
                className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-white px-3 py-1 text-xs font-medium text-rose-800 hover:bg-rose-50"
              >
                <RefreshCw className="h-3 w-3" />
                Retry Sync
              </button>
            </div>
          )}

          {showSheetSetup && isSignedIn ? (
            <SheetSetupPanel
              onCreateNew={handleCreateSpreadsheet}
              onConnectExisting={handleConnectExistingSpreadsheet}
              isBusy={setupBusy}
              error={setupError}
            />
          ) : activeView === 'leads' ? (
            !isSignedIn ? (
              <div className="space-y-5">
                {renderConnectGoogleCard(
                  'Sign in with Google directly inside the app to create or connect your Tekton Elevators spreadsheet. Every Walk-in, Incoming Call, Instagram, Website, Designer Page, and AI Chatbot lead is stored live in INR (₹) with a full AuditLog.'
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-semibold text-[#082447]">
                      6 Lead Intake Channels
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Capture Walk-in, Incoming Call, Instagram, Google Website,
                      Designer Page, and AI Chatbot inquiries in one Sheet.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-semibold text-[#082447]">
                      Full Update History
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Every new lead, status change, edit, note, and deletion is
                      confirmed and appended to the AuditLog tab in IST.
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white p-5">
                    <p className="text-sm font-semibold text-[#082447]">
                      Alerts &amp; Quick Follow-up
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      Track overdue follow-ups, toggle desktop alerts, and reach
                      customers via Call, WhatsApp, or Email.
                    </p>
                  </div>
                </div>
              </div>
            ) : !sheetConnection ? (
              <SheetSetupPanel
                onCreateNew={handleCreateSpreadsheet}
                onConnectExisting={handleConnectExistingSpreadsheet}
                isBusy={setupBusy}
                error={setupError}
              />
            ) : (
              <TektonLeadsView
                leads={leads}
                sheetConnection={sheetConnection}
                isLoading={loadingData}
                onRefresh={() => void syncSheet(sheetConnection)}
                onNewLead={() => navigate('new_lead')}
                onOpenLead={(lead) => {
                  setSelectedLeadId(lead.id);
                  setActiveView('lead_detail');
                }}
                onRequestStatusChange={requestStatusChange}
                onRequestDeleteLead={requestDeleteLead}
              />
            )
          ) : activeView === 'new_lead' ? (
            <div className="space-y-4">
              {!isSignedIn &&
                renderConnectGoogleCard(
                  'You can fill in the lead form right now. Sign in with Google when you are ready to save it directly to your spreadsheet.'
                )}
              <TektonLeadForm
                initialLead={editingLead}
                isSaving={saving}
                onCancel={() =>
                  editingLead
                    ? setActiveView('lead_detail')
                    : setActiveView('leads')
                }
                onSubmit={handleLeadFormSubmit}
              />
            </div>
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
              userEmail={userEmail || 'Guest'}
              busy={saving}
              onSaveAiLead={(lead) => createLeadInSheet(lead, true)}
            />
          ) : activeView === 'audit' ? (
            !isSignedIn ? (
              renderConnectGoogleCard(
                'Sign in with Google to view your live AuditLog tab synced from Google Sheets.'
              )
            ) : !sheetConnection ? (
              <SheetSetupPanel
                onCreateNew={handleCreateSpreadsheet}
                onConnectExisting={handleConnectExistingSpreadsheet}
                isBusy={setupBusy}
                error={setupError}
              />
            ) : (
              <AuditLogView
                audits={audits}
                sheetConnection={sheetConnection}
                loading={loadingData}
                onSync={() => void syncSheet(sheetConnection)}
                onOpenLeadId={(leadId) => {
                  if (leads.some((l) => l.id === leadId)) {
                    setSelectedLeadId(leadId);
                    setActiveView('lead_detail');
                  }
                }}
              />
            )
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
              sheetConnection={sheetConnection}
              userEmail={userEmail || null}
              isSignedIn={isSignedIn}
              isSigningIn={isSigningIn}
              leadsCount={leads.length}
              auditsCount={audits.length}
              syncing={loadingData}
              onSignIn={() => void handleLogin()}
              onSync={() => {
                if (sheetConnection) void syncSheet(sheetConnection);
              }}
              onSwitchSheet={handleSwitchSheet}
              onSignOut={handleSignOut}
              onOpenSheetSetup={() => setShowSheetSetup(true)}
            />
          )}
        </main>
      </div>

      <SignInModal
        open={signInModalOpen}
        isSigningIn={isSigningIn}
        notice={authNotice}
        reason={signInReason}
        onSignIn={() => void handleLogin()}
        onClose={() => setSignInModalOpen(false)}
      />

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
