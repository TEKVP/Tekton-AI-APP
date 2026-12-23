import { AuditLogEntry, BridgeConfig, TektonLead } from '../types';

// In-memory Bearer token cache only (never stored in localStorage or sessionStorage).
let sessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export function getSessionToken(): string | null {
  return sessionToken;
}

export class CrmApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (sessionToken) {
    headers.Authorization = `Bearer ${sessionToken}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  let data: Record<string, unknown> = {};
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    // ignore invalid json
  }

  if (!res.ok) {
    throw new CrmApiError(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`,
      res.status
    );
  }
  return data as T;
}

export interface AuthStatus {
  configured: boolean;
  needsSetup: boolean;
  envOverride: boolean;
}

export interface AuthResult {
  token: string;
  expiresAt: string;
  username: string;
  envOverride?: boolean;
}

export async function fetchAuthStatus(): Promise<AuthStatus> {
  return apiRequest<AuthStatus>('/api/auth/status');
}

export async function setupAdminCredentials(
  username: string,
  password: string
): Promise<AuthResult> {
  const result = await apiRequest<AuthResult>('/api/auth/setup', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setSessionToken(result.token);
  return result;
}

export async function loginWithCredentials(
  username: string,
  password: string
): Promise<AuthResult> {
  const result = await apiRequest<AuthResult>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setSessionToken(result.token);
  return result;
}

export async function changeAdminCredentials(
  currentPassword: string,
  newUsername: string,
  newPassword: string
): Promise<AuthResult> {
  const result = await apiRequest<AuthResult>('/api/auth/change-credentials', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newUsername, newPassword }),
  });
  setSessionToken(result.token);
  return result;
}

export async function logoutSession(): Promise<void> {
  try {
    if (sessionToken) {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    }
  } catch {
    // ignore logout errors
  } finally {
    setSessionToken(null);
  }
}

// --- Two-Way Google Sheets Apps Script Bridge API ---

export async function fetchBridgeConfig(): Promise<BridgeConfig> {
  return apiRequest<BridgeConfig>('/api/bridge/config');
}

export async function saveBridgeConfig(
  webAppUrl: string,
  sharedSecret: string
): Promise<BridgeConfig> {
  return apiRequest<BridgeConfig>('/api/bridge/config', {
    method: 'POST',
    body: JSON.stringify({ webAppUrl, sharedSecret }),
  });
}

export async function disconnectBridge(): Promise<void> {
  await apiRequest('/api/bridge/config', { method: 'DELETE' });
}

export async function syncViaBridge(): Promise<{
  leads: TektonLead[];
  audits: AuditLogEntry[];
}> {
  const data = await apiRequest<{
    ok?: boolean;
    error?: string;
    leads?: TektonLead[];
    audits?: AuditLogEntry[];
  }>('/api/bridge/sync', { method: 'POST' });

  if (data.ok === false) {
    throw new CrmApiError(data.error || 'Sheet bridge returned an error.', 502);
  }
  return {
    leads: Array.isArray(data.leads) ? data.leads : [],
    audits: Array.isArray(data.audits) ? data.audits : [],
  };
}

export async function mutateViaBridge(payload: {
  action: 'create' | 'update' | 'delete' | 'audit';
  lead?: TektonLead;
  audit?: AuditLogEntry;
  leadId?: string;
}): Promise<{ ok?: boolean; leadId?: string; rowNumber?: number; error?: string }> {
  const data = await apiRequest<{
    ok?: boolean;
    leadId?: string;
    rowNumber?: number;
    error?: string;
  }>('/api/bridge/mutate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  if (data.ok === false) {
    throw new CrmApiError(data.error || 'Failed to update Google Sheet via bridge.', 502);
  }
  return data;
}
